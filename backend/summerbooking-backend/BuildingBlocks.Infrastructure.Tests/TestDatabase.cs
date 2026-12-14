using Npgsql;

namespace BuildingBlocks.Infrastructure.Tests;

/// <summary>
/// Il PostgreSQL dei test d'integrazione: quello di sviluppo, oppure quello indicato da <c>SB_TEST_DB</c> (la CI).
/// </summary>
internal static class TestDatabase
{
	public static string ConnectionString { get; } =
		Environment.GetEnvironmentVariable("SB_TEST_DB")
		?? "Host=localhost;Port=5432;Database=summer_booking_dev;Username=postgres;Password=postgres";

	public static async Task<bool> IsAvailableAsync()
	{
		try
		{
			await using var db = new NpgsqlConnection(ConnectionString);
			await db.OpenAsync();
			return true;
		}
		catch (NpgsqlException)
		{
			return false;
		}
		catch (System.Net.Sockets.SocketException)
		{
			return false;
		}
	}
}
