using BuildingBlocks.Infrastructure.Persistence;
using Module.Payment.Domain;

namespace Module.Payment.Infrastructure;

/// <summary>Vincoli del modulo Payment che hanno un errore di dominio (due salvataggi contemporanei).</summary>
public static class PaymentConstraintErrors
{
	public static readonly IConstraintErrorMap Map = new ConstraintErrorMap(new Dictionary<string, ConstraintError>
	{
		["uq_payment_wallet_accounts_scope"] = new(409, PaymentErrors.PrepaidCardExists),
		["uq_payment_wallet_transactions_reverses"] = new(409, PaymentErrors.PrepaidCardMovementNotReversible),
		["uq_payment_ledger_entries_reversed_entry"] = new(409, PaymentErrors.EntryAlreadyVoided),
		["uq_payment_ledger_entries_replaces_entry"] = new(409, PaymentErrors.EntryAlreadyVoided),
		["uq_payment_payment_settings_property"] = new(409, Shared.Contracts.Errors.CommonErrorCodes.VersionConflict),
		["uq_payment_gateway_commission_settings_property"] = new(409, Shared.Contracts.Errors.CommonErrorCodes.VersionConflict),
	});
}
