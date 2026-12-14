using BuildingBlocks.Infrastructure.Persistence;
using Module.Identity.Domain;
using Module.Identity.Infrastructure.Configurations;

namespace Module.Identity.Infrastructure;

/// <summary>
/// Vincoli di Identity con il loro errore di dominio: quando due salvataggi arrivano insieme e il controllo applicativo
/// non basta, la violazione del vincolo dà lo stesso errore del controllo invece di un 500.
/// </summary>
public static class IdentityConstraintErrors
{
	public static readonly IConstraintErrorMap Map = new ConstraintErrorMap(new Dictionary<string, ConstraintError>
	{
		[AccountConfiguration.EmailAliveIndex] = new(409, IdentityErrors.EmailTaken),
	});
}
