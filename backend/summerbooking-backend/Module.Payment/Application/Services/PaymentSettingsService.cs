using BuildingBlocks.Application.Concurrency;
using BuildingBlocks.Application.Validation;
using Microsoft.Extensions.Options;
using Module.Payment.Application.Abstractions;
using Module.Payment.Application.Dtos;
using Module.Payment.Application.Validators;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;
using Shared.Contracts.Audit;
using Shared.Utils;

namespace Module.Payment.Application.Services;

/// <summary>Metodi online offerti da Summer Booking (sezione <c>Payment:Online</c>).</summary>
public sealed class OnlinePaymentOptions
{
	public const string Section = "Payment:Online";

	/// <summary>Codici dei metodi online offerti a tutti gli stabilimenti; senza configurazione, tutti.</summary>
	public List<string> Methods { get; set; } = Enum.GetValues<OnlineMethod>().Select(Codes.Of).ToList();
}

/// <summary>
/// Impostazioni dei pagamenti: quelle dello stabilimento (metodi online spenti, IVA dei consumi esterni) e le commissioni
/// di Summer Booking per canale, che decide il systemadmin.
/// </summary>
public sealed class PaymentSettingsService
{
	private readonly IPaymentSettingsRepository _settings;
	private readonly PaymentScope _scope;
	private readonly PaymentAudit _audit;
	private readonly OnlinePaymentOptions _online;
	private readonly SavePaymentSettingsValidator _settingsValidator;
	private readonly SaveCommissionSettingsValidator _commissionValidator;

	public PaymentSettingsService(
		IPaymentSettingsRepository settings, PaymentScope scope, PaymentAudit audit, IOptions<OnlinePaymentOptions> online,
		SavePaymentSettingsValidator settingsValidator, SaveCommissionSettingsValidator commissionValidator)
	{
		_settings = settings;
		_scope = scope;
		_audit = audit;
		_online = online.Value;
		_settingsValidator = settingsValidator;
		_commissionValidator = commissionValidator;
	}

	/// <summary>Metodi online offerti da Summer Booking, nell'ordine dell'elenco.</summary>
	public IReadOnlyList<OnlineMethod> AvailableMethods
		=> _online.Methods.Select(m => Codes.TryParse<OnlineMethod>(m, out var method) ? method : (OnlineMethod?)null).OfType<OnlineMethod>().Distinct().ToList();

	public async Task<PaymentSettingsDto> GetAsync(CancellationToken ct = default)
		=> Dto(await _settings.FindSettingsAsync(_scope.PropertyId, ct) ?? PaymentSettings.CreateDefault(_scope.PropertyId));

	/// <summary>Salva con il controllo di versione; la prima volta (riga non ancora creata) la versione è quella dei predefiniti.</summary>
	public async Task<PaymentSettingsDto> SaveAsync(SavePaymentSettingsRequest request, string version, CancellationToken ct = default)
	{
		_settingsValidator.EnsureValid(request);
		var propertyId = _scope.PropertyId;
		var settings = await _settings.FindSettingsAsync(propertyId, ct);
		var before = Dto(settings ?? PaymentSettings.CreateDefault(propertyId));
		VersionTag.EnsureMatches(before.Version, version);
		if (settings is null)
		{
			settings = PaymentSettings.CreateDefault(propertyId);
			_settings.Add(settings);
		}
		settings.Update(request.DisabledOnlineMethods.Select(m => Codes.TryParse<OnlineMethod>(m, out var method) ? method : default).ToList(),
			request.ConsumptionVatRate);
		await _settings.SaveChangesAsync(ct);
		var after = Dto(settings);
		await _audit.RecordAsync(AuditActionCodes.Payment.SettingsSaved, propertyId, AuditActionCodes.Payment.Targets.Settings, null,
			new Dictionary<string, object?>
			{
				["previousDisabledOnlineMethods"] = before.DisabledOnlineMethods, ["disabledOnlineMethods"] = after.DisabledOnlineMethods,
				["previousConsumptionVatRate"] = before.ConsumptionVatRate, ["consumptionVatRate"] = after.ConsumptionVatRate,
			}, ct: ct);
		return after;
	}

	public async Task<CommissionSettingsDto> GetCommissionAsync(Guid propertyId, CancellationToken ct = default)
		=> CommissionDto(await _settings.FindCommissionAsync(propertyId, ct) ?? GatewayCommissionSetting.CreateDefault(propertyId));

	public async Task<CommissionSettingsDto> SaveCommissionAsync(
		Guid propertyId, SaveCommissionSettingsRequest request, string version, CancellationToken ct = default)
	{
		_commissionValidator.EnsureValid(request);
		var commission = await _settings.FindCommissionAsync(propertyId, ct);
		var before = CommissionDto(commission ?? GatewayCommissionSetting.CreateDefault(propertyId));
		VersionTag.EnsureMatches(before.Version, version);
		if (commission is null)
		{
			commission = GatewayCommissionSetting.CreateDefault(propertyId);
			_settings.Add(commission);
		}
		commission.Update(new Dictionary<CommissionChannel, ChannelCommission>
		{
			[CommissionChannel.BeachSite] = Channel(request.BeachSite),
			[CommissionChannel.BeachIframe] = Channel(request.BeachIframe),
			[CommissionChannel.ServicesSite] = Channel(request.ServicesSite),
			[CommissionChannel.ServicesIframe] = Channel(request.ServicesIframe),
			[CommissionChannel.PaymentLink] = Channel(request.PaymentLink),
		});
		await _settings.SaveChangesAsync(ct);
		var after = CommissionDto(commission);
		await _audit.RecordAsync(AuditActionCodes.Payment.CommissionSettingsSaved, propertyId, AuditActionCodes.Payment.Targets.Settings, null,
			new Dictionary<string, object?> { ["previous"] = before with { Version = "" }, ["current"] = after with { Version = "" } },
			category: AuditCategory.Platform, ct: ct);
		return after;
	}

	private PaymentSettingsDto Dto(PaymentSettings s)
	{
		var disabled = s.DisabledOnlineMethods.Order().Select(Codes.Of).ToList();
		var dto = new PaymentSettingsDto(AvailableMethods.Select(Codes.Of).ToList(), disabled, s.ConsumptionVatRate, "");
		// riga mai salvata: la versione è l'impronta dei predefiniti, così il primo salvataggio ha comunque il controllo
		return dto with { Version = s.Id == 0 ? VersionTag.FromHash(dto) : VersionTag.FromRowVersion(s.Version) };
	}

	private static CommissionSettingsDto CommissionDto(GatewayCommissionSetting c)
	{
		static ChannelCommissionDto D(ChannelCommission x) => new(x.Rate, x.FixedFee, x.Exempt);
		var dto = new CommissionSettingsDto(c.PropertyId, D(c.BeachSite), D(c.BeachIframe), D(c.ServicesSite), D(c.ServicesIframe), D(c.PaymentLink), "");
		return dto with { Version = c.Id == 0 ? VersionTag.FromHash(dto) : VersionTag.FromRowVersion(c.Version) };
	}

	private static ChannelCommission Channel(ChannelCommissionDto d) => new(d.Rate, d.FixedFee, d.Exempt);
}
