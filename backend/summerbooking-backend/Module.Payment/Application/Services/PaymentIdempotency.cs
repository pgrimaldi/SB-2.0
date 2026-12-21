using BuildingBlocks.Application.Idempotency;
using Module.Payment.Application.Abstractions;
using Module.Payment.Domain.Entities;
using Shared.Infrastructure;

namespace Module.Payment.Application.Services;

/// <summary>Comandi di Payment già eseguiti, per il filtro comune dell'header <c>Idempotency-Key</c>.</summary>
public sealed class PaymentIdempotency : IProcessedCommandStore
{
	private readonly IProcessedCommandRepository _repository;
	private readonly IDateTimeProvider _clock;

	public PaymentIdempotency(IProcessedCommandRepository repository, IDateTimeProvider clock)
	{
		_repository = repository;
		_clock = clock;
	}

	public int KeyMaxLength => ProcessedCommand.KeyMaxLength;

	public string ErrorPrefix => "payment";

	public async Task<StoredCommand?> FindAsync(Guid propertyId, string key, CancellationToken ct = default)
		=> await _repository.FindAsync(propertyId, key, ct) is { } done
			? new StoredCommand(done.Method, done.Path, done.StatusCode, done.ResponseBody)
			: null;

	public Task RememberAsync(Guid propertyId, string key, string method, string path, int statusCode, string? body, CancellationToken ct = default)
		=> _repository.TryAddAsync(ProcessedCommand.Create(propertyId, key, method, path, statusCode, body, _clock.UtcNow), ct);
}
