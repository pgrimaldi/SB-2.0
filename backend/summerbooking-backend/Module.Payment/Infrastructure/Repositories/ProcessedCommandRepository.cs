using Module.Payment.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Module.Payment.Domain.Entities;
using Npgsql;

namespace Module.Payment.Infrastructure.Repositories;

public sealed class ProcessedCommandRepository : IProcessedCommandRepository
{
	private readonly DbContext _db;

	public ProcessedCommandRepository(DbContext db) => _db = db;

	public Task<ProcessedCommand?> FindAsync(Guid propertyId, string key, CancellationToken ct = default)
		=> _db.Set<ProcessedCommand>().AsNoTracking().FirstOrDefaultAsync(c => c.PropertyId == propertyId && c.IdempotencyKey == key, ct);

	public async Task TryAddAsync(ProcessedCommand command, CancellationToken ct = default)
	{
		_db.Set<ProcessedCommand>().Add(command);
		try
		{
			await _db.SaveChangesAsync(ct);
		}
		catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
		{
			// stessa chiave ricordata nel frattempo da una richiesta contemporanea: vale la sua
		}
		finally
		{
			_db.Entry(command).State = EntityState.Detached;
		}
	}

	public Task<int> PurgeBeforeAsync(DateTime cutoff, CancellationToken ct = default)
		=> _db.Set<ProcessedCommand>().Where(c => c.CreatedAt < cutoff).ExecuteDeleteAsync(ct);
}
