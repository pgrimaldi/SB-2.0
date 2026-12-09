using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace BuildingBlocks.Infrastructure.Persistence;

/// <summary>
/// Blocco pessimistico di riga (<c>SELECT … FOR UPDATE</c>) su una query LINQ. EF Core non ha un operatore per il
/// blocco: la query si marca con <see cref="ForUpdate{T}"/> e <see cref="RowLockInterceptor"/> aggiunge la clausola al
/// comando. Il blocco dura fino alla fine della transazione, quindi la query va eseguita dentro una transazione aperta.
/// </summary>
public static class RowLocks
{
	internal const string Tag = "row-lock: for update";

	/// <summary>Blocca le righe lette dalla query fino alla fine della transazione.</summary>
	public static IQueryable<T> ForUpdate<T>(this IQueryable<T> query) => query.TagWith(Tag);
}

/// <summary>Aggiunge <c>FOR UPDATE</c> alle query marcate con <see cref="RowLocks.ForUpdate{T}"/>.</summary>
public sealed class RowLockInterceptor : DbCommandInterceptor
{
	public static readonly RowLockInterceptor Instance = new();

	private static readonly string Marker = "-- " + RowLocks.Tag;

	private RowLockInterceptor() { }

	public override InterceptionResult<DbDataReader> ReaderExecuting(
		DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result)
	{
		Apply(command);
		return result;
	}

	public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
		DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
	{
		Apply(command);
		return ValueTask.FromResult(result);
	}

	private static void Apply(DbCommand command)
	{
		if (command.CommandText.StartsWith(Marker, StringComparison.Ordinal))
			command.CommandText += " FOR UPDATE";
	}
}
