using BuildingBlocks.Infrastructure.Messaging;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Npgsql;
using Shared.Contracts.Events;
using Shared.Contracts.Identity;
using Shared.Infrastructure;

namespace BuildingBlocks.Infrastructure.Tests;

/// <summary>
/// Prova l'outbox contro un PostgreSQL vero, in uno schema creato per i test e poi tolto: consegna subito dopo il
/// salvataggio, evento salvato con l'azione, gestore che fallisce e viene ripreso dal dispatcher, azione mai salvata.
/// </summary>
/// <remarks>Si salta da se' se PostgreSQL non risponde.</remarks>
public sealed class OutboxTests : IClassFixture<OutboxTests.SchemaFixture>
{
	private static readonly string Conn = TestDatabase.ConnectionString;

	private readonly bool _available;

	public OutboxTests(SchemaFixture fixture)
	{
		_available = fixture.Available;
	}

	/// <summary>Schema del test, creato una volta per la classe: EF tiene in cache un modello per tipo di contesto.</summary>
	public sealed class SchemaFixture : IAsyncLifetime
	{
		public static readonly string Schema = $"outbox_test_{Guid.NewGuid():N}"[..24];

		public bool Available { get; private set; }

		public async Task InitializeAsync()
		{
			Available = await TestDatabase.IsAvailableAsync();
			if (!Available)
				return;
			await using var provider = Build(out _);
			await using var scope = provider.CreateAsyncScope();
			var db = scope.ServiceProvider.GetRequiredService<NotesContext>();
			// Il nome dello schema lo genera il test: nessun dato esterno entra nel DDL.
			// Npgsql diretto: lo script contiene graffe ('{}'::text[]) che ExecuteSqlRaw leggerebbe come segnaposto.
			await using var connection = new NpgsqlConnection(Conn);
			await connection.OpenAsync();
			await using var cmd = connection.CreateCommand();
			cmd.CommandText = "CREATE SCHEMA " + Schema + "; " + db.Database.GenerateCreateScript();
			await cmd.ExecuteNonQueryAsync();
		}

		public async Task DisposeAsync()
		{
			if (!Available)
				return;
			await using var db = new NpgsqlConnection(Conn);
			await db.OpenAsync();
			await using var cmd = db.CreateCommand();
			cmd.CommandText = $"DROP SCHEMA IF EXISTS {Schema} CASCADE";
			await cmd.ExecuteNonQueryAsync();
		}
	}

	[Fact]
	public async Task Dopo_il_salvataggio_l_evento_si_consegna_subito_e_resta_come_consegnato()
	{
		if (!_available)
			return;
		await using var provider = Build(out var log);
		var @event = NewEvent();

		await using (var scope = provider.CreateAsyncScope())
		{
			var db = scope.ServiceProvider.GetRequiredService<NotesContext>();
			db.Notes.Add(new Note { Text = "prima" });
			await db.SaveChangesAsync();
			await scope.ServiceProvider.GetRequiredService<IIntegrationEventPublisher>().PublishAsync(@event);
			Assert.Equal([@event.EventId], log.Received);
		}

		var row = await RowAsync(provider, @event.EventId);
		Assert.NotNull(row.ProcessedAt);
		Assert.Equal(0, row.Attempts);
	}

	[Fact]
	public async Task Prima_del_salvataggio_l_evento_si_salva_con_l_azione_e_lo_consegna_il_dispatcher()
	{
		if (!_available)
			return;
		await using var provider = Build(out var log);
		var @event = NewEvent();

		await using (var scope = provider.CreateAsyncScope())
		{
			var db = scope.ServiceProvider.GetRequiredService<NotesContext>();
			db.Notes.Add(new Note { Text = "insieme" });
			await scope.ServiceProvider.GetRequiredService<IIntegrationEventPublisher>().PublishAsync(@event);
			Assert.Empty(log.Received);
			Assert.Null(await FindAsync(provider, @event.EventId));
			await db.SaveChangesAsync();
		}

		await RunDispatcherUntilAsync(provider, @event.EventId, () => log.Received.Contains(@event.EventId));
		Assert.NotNull((await RowAsync(provider, @event.EventId)).ProcessedAt);
	}

	[Fact]
	public async Task Se_l_azione_non_si_salva_l_evento_non_esiste()
	{
		if (!_available)
			return;
		await using var provider = Build(out var log);
		var @event = NewEvent();

		await using (var scope = provider.CreateAsyncScope())
		{
			scope.ServiceProvider.GetRequiredService<NotesContext>().Notes.Add(new Note { Text = "mai salvata" });
			await scope.ServiceProvider.GetRequiredService<IIntegrationEventPublisher>().PublishAsync(@event);
		}

		Assert.Null(await FindAsync(provider, @event.EventId));
		Assert.Empty(log.Received);
	}

	[Fact]
	public async Task La_transazione_di_un_altro_modulo_non_trattiene_l_evento()
	{
		if (!_available)
			return;
		await using var provider = Build(out var log);
		var @event = NewEvent();

		await using (var scope = provider.CreateAsyncScope())
		{
			var other = scope.ServiceProvider.GetRequiredService<OtherContext>();
			await using var otherTransaction = await other.Database.BeginTransactionAsync();
			var db = scope.ServiceProvider.GetRequiredService<NotesContext>();
			db.Notes.Add(new Note { Text = "salvata dal modulo che pubblica" });
			await db.SaveChangesAsync();

			await scope.ServiceProvider.GetRequiredService<IIntegrationEventPublisher>().PublishAsync(@event);
			Assert.Equal([@event.EventId], log.Received);

			await otherTransaction.RollbackAsync();
		}

		Assert.NotNull((await RowAsync(provider, @event.EventId)).ProcessedAt);
	}

	[Fact]
	public async Task Un_gestore_che_fallisce_viene_ripreso_senza_riconsegnare_agli_altri()
	{
		if (!_available)
			return;
		await using var provider = Build(out var log, failFirst: true);
		var @event = NewEvent();

		await using (var scope = provider.CreateAsyncScope())
		{
			var db = scope.ServiceProvider.GetRequiredService<NotesContext>();
			db.Notes.Add(new Note { Text = "con errore" });
			await db.SaveChangesAsync();
			await scope.ServiceProvider.GetRequiredService<IIntegrationEventPublisher>().PublishAsync(@event);
		}

		var failed = await RowAsync(provider, @event.EventId);
		Assert.Null(failed.ProcessedAt);
		Assert.Equal(1, failed.Attempts);
		Assert.Single(failed.DeliveredHandlers);
		Assert.Equal([@event.EventId], log.Received);

		await RunDispatcherUntilAsync(provider, @event.EventId, () => log.Flaky.Count(id => id == @event.EventId) == 2);
		var row = await RowAsync(provider, @event.EventId);
		Assert.NotNull(row.ProcessedAt);
		Assert.Equal(2, row.DeliveredHandlers.Count);
		Assert.Equal([@event.EventId], log.Received);
	}

	private static CustomerRenamed NewEvent() => new(Guid.CreateVersion7(), DateTime.UtcNow, Guid.NewGuid(), Guid.NewGuid(), "Prova Outbox");

	private static ServiceProvider Build(out HandlerLog log, bool failFirst = false)
	{
		log = new HandlerLog(failFirst);
		var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
		{
			["Outbox:PollInterval"] = "00:00:00.200",
			["Outbox:FirstRetryDelay"] = "00:00:00.100",
		}).Build();

		var services = new ServiceCollection();
		services.AddLogging();
		services.AddSingleton<IDateTimeProvider, SystemDateTimeProvider>();
		services.AddSingleton(log);
		var schema = SchemaFixture.Schema;
		services.AddDbContext<NotesContext>(o => o.UseNpgsql(Conn));
		services.AddOutboxMessaging(configuration);
		// Lo store dei test fa la parte di Identity, il modulo che pubblica CustomerRenamed; OtherContext fa la parte di un
		// altro modulo con le sue transazioni.
		services.AddModuleOutbox<NotesContext>("identity");
		services.AddDbContext<OtherContext>(o => o.UseNpgsql(Conn));
		services.AddModuleOutbox<OtherContext>("booking");
		services.AddScoped<IIntegrationEventHandler<CustomerRenamed>, RecordingHandler>();
		services.AddScoped<IIntegrationEventHandler<CustomerRenamed>, FlakyHandler>();
		return services.BuildServiceProvider();
	}

	/// <summary>
	/// Avvia il dispatcher finche' i gestori non hanno ricevuto l'evento e l'esito non e' scritto nell'outbox: il
	/// dispatcher registra l'esito dopo aver chiamato i gestori, quindi guardare solo i gestori lascerebbe una gara.
	/// </summary>
	private static async Task RunDispatcherUntilAsync(ServiceProvider provider, Guid eventId, Func<bool> delivered)
	{
		var dispatcher = provider.GetServices<IHostedService>().Single();
		await dispatcher.StartAsync(CancellationToken.None);
		try
		{
			var until = DateTime.UtcNow.AddSeconds(15);
			while (DateTime.UtcNow < until && !(delivered() && (await FindAsync(provider, eventId))?.ProcessedAt is not null))
				await Task.Delay(100);
			Assert.True(delivered(), "Il dispatcher non ha consegnato l'evento in tempo");
		}
		finally
		{
			await dispatcher.StopAsync(CancellationToken.None);
		}
	}

	private static async Task<OutboxMessage?> FindAsync(ServiceProvider provider, Guid id)
	{
		await using var scope = provider.CreateAsyncScope();
		return await scope.ServiceProvider.GetRequiredService<NotesContext>().Set<OutboxMessage>().AsNoTracking().SingleOrDefaultAsync(m => m.Id == id);
	}

	private static async Task<OutboxMessage> RowAsync(ServiceProvider provider, Guid id)
		=> await FindAsync(provider, id) ?? throw new InvalidOperationException("Evento non trovato nell'outbox");

	public sealed class HandlerLog(bool failFirst)
	{
		public List<Guid> Received { get; } = [];

		public List<Guid> Flaky { get; } = [];

		public bool FailFirst { get; } = failFirst;
	}

	private sealed class RecordingHandler(HandlerLog log) : IIntegrationEventHandler<CustomerRenamed>
	{
		public Task HandleAsync(CustomerRenamed @event, CancellationToken ct = default)
		{
			lock (log)
				log.Received.Add(@event.EventId);
			return Task.CompletedTask;
		}
	}

	private sealed class FlakyHandler(HandlerLog log) : IIntegrationEventHandler<CustomerRenamed>
	{
		public Task HandleAsync(CustomerRenamed @event, CancellationToken ct = default)
		{
			int calls;
			lock (log)
			{
				log.Flaky.Add(@event.EventId);
				calls = log.Flaky.Count(id => id == @event.EventId);
			}
			if (log.FailFirst && calls == 1)
				throw new InvalidOperationException("Errore simulato al primo tentativo");
			return Task.CompletedTask;
		}
	}

	public sealed class Note
	{
		public long Id { get; set; }

		public string Text { get; set; } = "";
	}

	/// <summary>Un altro modulo: stesso schema di prova, contesto e connessione propri.</summary>
	public sealed class OtherContext(DbContextOptions<OtherContext> options) : DbContext(options)
	{
		protected override void OnModelCreating(ModelBuilder modelBuilder)
		{
			modelBuilder.HasDefaultSchema(SchemaFixture.Schema);
			modelBuilder.AddOutbox(SchemaFixture.Schema);
		}
	}

	public sealed class NotesContext(DbContextOptions<NotesContext> options) : DbContext(options)
	{
		public DbSet<Note> Notes => Set<Note>();

		protected override void OnModelCreating(ModelBuilder modelBuilder)
		{
			modelBuilder.HasDefaultSchema(SchemaFixture.Schema);
			modelBuilder.AddOutbox(SchemaFixture.Schema);
			modelBuilder.Entity<Note>().ToTable("notes");
		}
	}
}
