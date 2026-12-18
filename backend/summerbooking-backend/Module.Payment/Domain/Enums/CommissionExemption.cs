namespace Module.Payment.Domain.Enums;

/// <summary>
/// Vecchio motivo di esenzione dalla commissione, sostituito dal flag di esenzione per canale di
/// <see cref="Entities.GatewayCommissionSetting"/>. Resta solo perché lo citano le migration già applicate.
/// </summary>
public enum CommissionExemption
{
	None = 0,
	IframeOnly = 1,
	Always = 2
}
