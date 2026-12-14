using System.Collections.Concurrent;
using Npgsql;

namespace Boot.IntegrationTests.Database;

/// <summary>
/// Un'API avviata una volta per tutti i test che scrivono nel database, eseguiti uno alla volta (stessa collezione):
/// il cancello della concorrenza è unico e due scenari in parallelo si disturberebbero. Alla fine cancella gli
/// stabilimenti di prova creati, anche se un test è fallito.
/// </summary>
public sealed class DatabaseFixture : IAsyncLifetime
{
	private readonly ConcurrentBag<Guid> _properties = [];

	public DatabaseBootFactory Factory { get; } = new();

	/// <summary>Falso se PostgreSQL non risponde: i test non hanno niente da dire e finiscono subito.</summary>
	public bool Available { get; private set; }

	public async Task InitializeAsync()
	{
		try
		{
			await using var db = new NpgsqlConnection(DatabaseBootFactory.ConnectionString);
			await db.OpenAsync();
			Available = true;
		}
		catch (Exception)
		{
			Available = false;
		}
	}

	/// <summary>
	/// Scenario costruito una volta e condiviso dai casi di una classe (xUnit crea un'istanza della classe per ogni caso).
	/// </summary>
	public async Task<T> SharedAsync<T>(string key, Func<Task<T>> build) where T : class
		=> (T)await _shared.GetOrAdd(key, _ => new Lazy<Task<object>>(async () => await build())).Value;

	private readonly ConcurrentDictionary<string, Lazy<Task<object>>> _shared = new();

	public async Task<TestProperty> NewPropertyAsync(string name)
	{
		var property = await TestProperty.RegisterAsync(Factory, name);
		_properties.Add(property.Id);
		return property;
	}

	public async Task DisposeAsync()
	{
		try
		{
			foreach (var id in _properties)
				await TestProperty.DeleteAsync(DatabaseBootFactory.ConnectionString, id);
		}
		finally
		{
			await Factory.DisposeAsync();
		}
	}
}

[CollectionDefinition(Name)]
public sealed class DatabaseCollection : ICollectionFixture<DatabaseFixture>
{
	public const string Name = "Database";
}
