using BuildingBlocks.Infrastructure.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Module.Payment.Application.Services;
using Shared.Infrastructure;

namespace Module.Payment.Infrastructure.Infras;

/// <summary>Intervalli dei job di Payment (sezione <c>Payment:Jobs</c>); senza configurazione valgono i predefiniti.</summary>
public sealed class PaymentJobOptions
{
	public const string Section = "Payment:Jobs";

	/// <summary>Ogni quanto si controllano le scadenze dello scadenziario.</summary>
	public TimeSpan RemindersEvery { get; set; } = TimeSpan.FromMinutes(15);

	/// <summary>Preavviso della scadenza vicina.</summary>
	public TimeSpan ReminderNotice { get; set; } = TimeSpan.FromHours(24);

	/// <summary>Ogni quanto si elaborano gli eventi arrivati da Stripe.</summary>
	public TimeSpan WebhooksEvery { get; set; } = TimeSpan.FromSeconds(10);

	/// <summary>Ogni quanto si controllano link scaduti, promemoria dei link, blocchi della garanzia e rilasci.</summary>
	public TimeSpan OnlineEvery { get; set; } = TimeSpan.FromMinutes(1);
}

/// <summary>
/// Elabora gli eventi di Stripe registrati dal webhook, in ordine di arrivo, con nuovi tentativi per quelli falliti. Con più
/// istanze lavora solo quella che prende il lock.
/// </summary>
public sealed class StripeWebhookJob : BackgroundService
{
	private const string LockName = "payment.webhooks";

	private readonly IServiceScopeFactory _scopes;
	private readonly IDateTimeProvider _clock;
	private readonly ILogger<StripeWebhookJob> _logger;
	private readonly PaymentJobOptions _options;

	public StripeWebhookJob(IServiceScopeFactory scopes, IDateTimeProvider clock, ILogger<StripeWebhookJob> logger, IOptions<PaymentJobOptions> options)
	{
		_scopes = scopes;
		_clock = clock;
		_logger = logger;
		_options = options.Value;
	}

	protected override async Task ExecuteAsync(CancellationToken stoppingToken)
	{
		using var timer = new PeriodicTimer(_options.WebhooksEvery);
		do
		{
			try
			{
				await using var held = await JobLock.TryAcquireAsync<DbContext>(_scopes, LockName, stoppingToken);
				if (held is null)
					continue;
				IReadOnlyList<long> ids;
				using (var scope = _scopes.CreateScope())
					ids = await scope.ServiceProvider.GetRequiredService<Application.Abstractions.IOnlinePaymentRepository>()
						.ListEventsToProcessAsync(_clock.UtcNow, 100, stoppingToken);
				foreach (var id in ids)
				{
					// un evento per scope: un errore non si porta dietro le modifiche degli altri
					using var scope = _scopes.CreateScope();
					await scope.ServiceProvider.GetRequiredService<StripeWebhookService>().ProcessAsync(id, stoppingToken);
				}
			}
			catch (Exception ex) when (ex is not OperationCanceledException)
			{
				_logger.LogError(ex, "Elaborazione degli eventi Stripe non riuscita");
			}
		}
		while (await timer.WaitForNextTickAsync(stoppingToken));
	}
}

/// <summary>
/// Scadenze dei pagamenti online: link scaduti (con l'annullo della prenotazione se richiesto) e promemoria 12 ore prima,
/// blocco della carta a garanzia 2 giorni prima, rilascio dopo il giorno successivo alla fine, blocchi scaduti su Stripe.
/// </summary>
public sealed class OnlinePaymentJob : BackgroundService
{
	private const string LockName = "payment.online";

	private readonly IServiceScopeFactory _scopes;
	private readonly IDateTimeProvider _clock;
	private readonly ILogger<OnlinePaymentJob> _logger;
	private readonly PaymentJobOptions _options;

	public OnlinePaymentJob(IServiceScopeFactory scopes, IDateTimeProvider clock, ILogger<OnlinePaymentJob> logger, IOptions<PaymentJobOptions> options)
	{
		_scopes = scopes;
		_clock = clock;
		_logger = logger;
		_options = options.Value;
	}

	protected override async Task ExecuteAsync(CancellationToken stoppingToken)
	{
		using var timer = new PeriodicTimer(_options.OnlineEvery);
		do
		{
			try
			{
				await using var held = await JobLock.TryAcquireAsync<DbContext>(_scopes, LockName, stoppingToken);
				if (held is null)
					continue;
				await RunAsync("link scaduti", (sp, now, ct) => sp.GetRequiredService<PaymentLinkService>().ExpireAsync(now, ct), stoppingToken);
				await RunAsync("promemoria dei link", (sp, now, ct) => sp.GetRequiredService<PaymentLinkService>().RemindAsync(now, ct), stoppingToken);
				await RunAsync("blocchi della garanzia", (sp, now, ct) => sp.GetRequiredService<GuaranteeService>().PlaceHoldsAsync(now, ct), stoppingToken);
				await RunAsync("garanzie liberate", (sp, now, ct) => sp.GetRequiredService<GuaranteeService>().ReleaseDueAsync(now, ct), stoppingToken);
				await RunAsync("collegamenti Stripe scaduti", (sp, now, ct) => sp.GetRequiredService<Application.Abstractions.IOnlinePaymentRepository>()
					.DeleteExpiredStatesAsync(now.AddDays(-1), ct), stoppingToken);
				await RunAsync("comandi ricordati scaduti", (sp, now, ct) => sp.GetRequiredService<Application.Abstractions.IProcessedCommandRepository>()
					.PurgeBeforeAsync(now.AddDays(-7), ct), stoppingToken);
				await RunAsync("carte salvate non usate", (sp, now, ct) => sp.GetRequiredService<SavedCardService>().PurgeUnusedAsync(now, ct), stoppingToken);
				await RunAsync("blocchi scaduti", (sp, now, ct) => sp.GetRequiredService<GuaranteeService>().RefreshExpiredAsync(now, ct), stoppingToken);
			}
			catch (Exception ex) when (ex is not OperationCanceledException)
			{
				_logger.LogError(ex, "Scadenze dei pagamenti online non riuscite");
			}
		}
		while (await timer.WaitForNextTickAsync(stoppingToken));
	}

	private async Task RunAsync(string what, Func<IServiceProvider, DateTime, CancellationToken, Task<int>> step, CancellationToken ct)
	{
		try
		{
			using var scope = _scopes.CreateScope();
			var done = await step(scope.ServiceProvider, _clock.UtcNow, ct);
			if (done > 0)
				_logger.LogInformation("Pagamenti online, {What}: {Count}", what, done);
		}
		catch (Exception ex) when (ex is not OperationCanceledException)
		{
			_logger.LogError(ex, "Pagamenti online, {What}: non riuscito", what);
		}
	}
}

/// <summary>
/// A intervalli di <see cref="PaymentJobOptions.RemindersEvery"/>: avvisi in campanella dello scadenziario (scadenza vicina
/// e scadenza superata). Con più istanze lavora solo quella che prende il lock, così un avviso non parte due volte.
/// </summary>
public sealed class ReminderJob : BackgroundService
{
	private const string LockName = "payment.reminders";

	private readonly IServiceScopeFactory _scopes;
	private readonly IDateTimeProvider _clock;
	private readonly ILogger<ReminderJob> _logger;
	private readonly PaymentJobOptions _options;

	public ReminderJob(IServiceScopeFactory scopes, IDateTimeProvider clock, ILogger<ReminderJob> logger, IOptions<PaymentJobOptions> options)
	{
		_scopes = scopes;
		_clock = clock;
		_logger = logger;
		_options = options.Value;
	}

	protected override async Task ExecuteAsync(CancellationToken stoppingToken)
	{
		using var timer = new PeriodicTimer(_options.RemindersEvery);
		do
		{
			try
			{
				await using var held = await JobLock.TryAcquireAsync<DbContext>(_scopes, LockName, stoppingToken);
				if (held is null)
					continue;
				using var scope = _scopes.CreateScope();
				var sent = await scope.ServiceProvider.GetRequiredService<ReminderNotifier>().NotifyAsync(_clock.UtcNow, _options.ReminderNotice, stoppingToken);
				if (sent > 0)
					_logger.LogInformation("Avvisi dello scadenziario mandati: {Count}", sent);
			}
			catch (Exception ex) when (ex is not OperationCanceledException)
			{
				_logger.LogError(ex, "Avvisi dello scadenziario non riusciti");
			}
		}
		while (await timer.WaitForNextTickAsync(stoppingToken));
	}
}
