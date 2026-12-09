using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace BuildingBlocks.Infrastructure.Persistence;

/// <summary>Errore di dominio che corrisponde alla violazione di un vincolo del database.</summary>
public sealed record ConstraintError(int HttpStatus, string Code);

/// <summary>
/// Vincoli unici, CHECK e di esclusione di un modulo che hanno un errore di dominio. Il controllo applicativo prima
/// del salvataggio dà l'errore giusto quasi sempre; il vincolo è la rete di sicurezza quando due salvataggi arrivano
/// insieme, e con questa mappa diventa lo stesso 409/422 invece di un 500.
/// </summary>
public interface IConstraintErrorMap
{
	IReadOnlyDictionary<string, ConstraintError> Errors { get; }
}

public sealed class ConstraintErrorMap : IConstraintErrorMap
{
	public ConstraintErrorMap(IReadOnlyDictionary<string, ConstraintError> errors) => Errors = errors;

	public IReadOnlyDictionary<string, ConstraintError> Errors { get; }
}

public static class DbErrors
{
	/// <summary>
	/// Nome del vincolo unico, CHECK o di esclusione violato, oppure null per gli altri errori. Vale per il salvataggio
	/// (<see cref="DbUpdateException"/>) e per il commit, dove arrivano i vincoli differiti.
	/// </summary>
	public static string? ViolatedConstraint(Exception exception)
		=> (exception as PostgresException ?? (exception as DbUpdateException)?.InnerException as PostgresException) is { } pg
			&& pg.SqlState is PostgresErrorCodes.UniqueViolation or PostgresErrorCodes.CheckViolation or PostgresErrorCodes.ExclusionViolation
				? pg.ConstraintName
				: null;
}
