using Module.Booking.Application.Dtos;
using Shared.Contracts.Errors;
using Shared.Contracts.Identity;

namespace Module.Booking.Application.Services;

/// <summary>
/// Ricerca testuale e ordine degli elenchi delle prenotazioni: non devono rivelare quello che la riga nasconde. Senza
/// accesso ai clienti si cerca solo per numero di prenotazione e postazione; con l'accesso ai clienti anche per nome; per
/// email e telefono solo chi può contattarli.
/// </summary>
public sealed class ReservationSearch
{
	private readonly ICustomerDirectory _customers;
	private readonly SpotDirectory _spots;
	private readonly BookingScope _scope;

	public ReservationSearch(ICustomerDirectory customers, SpotDirectory spots, BookingScope scope)
	{
		_customers = customers;
		_spots = spots;
		_scope = scope;
	}

	/// <summary>La ricerca guarda anche il nome del cliente copiato nella prenotazione.</summary>
	public bool ByCustomerName => _scope.CanSeeCustomerNames;

	/// <summary>
	/// Clienti dello stabilimento che corrispondono al testo: con <paramref name="max"/> i più attivi fino al tetto, senza
	/// tutti. Nessuno per chi non vede i clienti.
	/// </summary>
	public async Task<IReadOnlyList<Guid>> CustomerIdsAsync(string term, int? max, CancellationToken ct = default)
	{
		if (!_scope.CanSeeCustomerNames)
			return [];
		var propertyId = _scope.PropertyId;
		var contacts = _scope.CanSeeCustomerContacts;
		return max is { } limit
			? await _customers.SearchAsync(propertyId, term, limit, contacts, ct)
			: await _customers.SearchAllAsync(propertyId, term, contacts, ct);
	}

	/// <summary>Postazioni della mappa il cui nome di oggi contiene il testo; con <paramref name="max"/> al massimo tante.</summary>
	public async Task<IReadOnlyList<Guid>> SpotIdsAsync(string term, int? max, CancellationToken ct = default)
	{
		var spots = (await _spots.AllAsync(ct)).Values
			.Where(s => s.Label is { } label && label.Contains(term, StringComparison.OrdinalIgnoreCase))
			.Select(s => s.Id);
		return (max is { } limit ? spots.Take(limit) : spots).ToList();
	}

	/// <summary>
	/// L'ordine per una colonna nascosta all'utente ne farebbe dedurre i valori: per nome del cliente solo con l'accesso ai
	/// clienti, per importo solo per chi vede gli importi.
	/// </summary>
	public void EnsureSortable(string? sortField)
	{
		if ((sortField == ReservationTableFields.CustomerName && !_scope.CanSeeCustomerNames)
			|| (sortField is not null && BookingListFields.Amounts.Contains(sortField) && !_scope.CanSeeAmounts))
			throw DomainException.Forbidden(CommonErrorCodes.Forbidden);
	}
}
