using BuildingBlocks.Infrastructure.Persistence;
using Shared.Contracts.Errors;

namespace Module.Booking.Infrastructure;

/// <summary>
/// Vincoli di Booking con il loro errore di dominio: quando due salvataggi arrivano insieme e il controllo applicativo
/// non basta, la violazione del vincolo dà lo stesso errore del controllo invece di un 500.
/// </summary>
public static class BookingConstraintErrors
{
	public static readonly IConstraintErrorMap Map = new ConstraintErrorMap(new Dictionary<string, ConstraintError>
	{
		// Due primi salvataggi delle impostazioni Sharing con la stessa versione: il secondo trova la riga già creata.
		["uq_booking_resale_settings_property"] = new(409, CommonErrorCodes.VersionConflict),
	});
}
