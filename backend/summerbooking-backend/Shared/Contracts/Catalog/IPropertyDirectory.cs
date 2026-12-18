namespace Shared.Contracts.Catalog;

/// <summary>Nome, città e titolare di uno stabilimento.</summary>
public sealed record PropertyCard(Guid Id, string Name, string? City, Guid? OwnerUserId);

/// <summary>Dati anagrafici degli stabilimenti per gli altri moduli (Payment): lo implementa Catalog.</summary>
public interface IPropertyDirectory
{
	/// <summary>Stabilimenti per id; quelli che non esistono mancano.</summary>
	Task<IReadOnlyDictionary<Guid, PropertyCard>> FindManyAsync(IReadOnlyCollection<Guid> propertyIds, CancellationToken ct = default);
}
