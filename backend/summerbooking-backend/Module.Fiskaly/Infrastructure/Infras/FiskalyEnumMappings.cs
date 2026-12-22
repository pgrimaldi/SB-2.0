using Module.Fiskaly.Domain.Enums;
using Npgsql;
using Npgsql.EntityFrameworkCore.PostgreSQL.Infrastructure;

namespace Module.Fiskaly.Infrastructure.Infras;

/// <summary>
/// Enum nativi del modulo, in un solo elenco per runtime e design-time. Servono due registrazioni:
/// sul data source (per Npgsql) e nelle opzioni EF (altrimenti EF scrive l'enum come intero e
/// PostgreSQL risponde 42804). In coppia con <c>HasPostgresEnum</c> in <see cref="DbContext"/>.
/// </summary>
internal static class FiskalyEnumMappings
{
	public static void Apply(NpgsqlDataSourceBuilder builder)
	{
		builder.MapEnum<FiscalSetupLevel>("fiskaly.fiscal_setup_level");
		builder.MapEnum<FiskalyOrgState>("fiskaly.org_state");
		builder.MapEnum<FiskalyEntityState>("fiskaly.entity_state");
		builder.MapEnum<FiskalyEntityMode>("fiskaly.entity_mode");
		builder.MapEnum<FiskalySystemType>("fiskaly.system_type");
		builder.MapEnum<FiskalyMediaOrigin>("fiskaly.media_origin");
		builder.MapEnum<FiskalyMediaKind>("fiskaly.media_kind");
		builder.MapEnum<ReceiptKind>("fiskaly.receipt_kind");
		builder.MapEnum<ReceiptSource>("fiskaly.receipt_source");
		builder.MapEnum<ReceiptRecordState>("fiskaly.receipt_record_state");
		builder.MapEnum<RecordMode>("fiskaly.record_mode");
		builder.MapEnum<FiskalyPaymentMode>("fiskaly.payment_mode");
		builder.MapEnum<LanguageCode>("fiskaly.language_code");
		builder.MapEnum<LineItemType>("fiskaly.line_item_type");
		builder.MapEnum<FiskalyEntryType>("fiskaly.entry_type");
		builder.MapEnum<FiskalyEntryCategory>("fiskaly.entry_category");
		builder.MapEnum<FiskalyVatKind>("fiskaly.vat_kind");
		builder.MapEnum<ReceiptLogStep>("fiskaly.receipt_log_step");
		builder.MapEnum<LogResult>("fiskaly.log_result");
		builder.MapEnum<FiskalyRecordState>("fiskaly.fiskaly_record_state");
		builder.MapEnum<FiskalyPaymentType>("fiskaly.payment_type");
		builder.MapEnum<CardKind>("fiskaly.card_kind");
		builder.MapEnum<VoucherKind>("fiskaly.voucher_kind");
		builder.MapEnum<OutstandingConcept>("fiskaly.outstanding_concept");
	}

	public static NpgsqlDbContextOptionsBuilder Apply(NpgsqlDbContextOptionsBuilder options)
	{
		const string schema = DbContext.Schema;
		options.MapEnum<FiscalSetupLevel>("fiscal_setup_level", schema);
		options.MapEnum<FiskalyOrgState>("org_state", schema);
		options.MapEnum<FiskalyEntityState>("entity_state", schema);
		options.MapEnum<FiskalyEntityMode>("entity_mode", schema);
		options.MapEnum<FiskalySystemType>("system_type", schema);
		options.MapEnum<FiskalyMediaOrigin>("media_origin", schema);
		options.MapEnum<FiskalyMediaKind>("media_kind", schema);
		options.MapEnum<ReceiptKind>("receipt_kind", schema);
		options.MapEnum<ReceiptSource>("receipt_source", schema);
		options.MapEnum<ReceiptRecordState>("receipt_record_state", schema);
		options.MapEnum<RecordMode>("record_mode", schema);
		options.MapEnum<FiskalyPaymentMode>("payment_mode", schema);
		options.MapEnum<LanguageCode>("language_code", schema);
		options.MapEnum<LineItemType>("line_item_type", schema);
		options.MapEnum<FiskalyEntryType>("entry_type", schema);
		options.MapEnum<FiskalyEntryCategory>("entry_category", schema);
		options.MapEnum<FiskalyVatKind>("vat_kind", schema);
		options.MapEnum<ReceiptLogStep>("receipt_log_step", schema);
		options.MapEnum<LogResult>("log_result", schema);
		options.MapEnum<FiskalyRecordState>("fiskaly_record_state", schema);
		options.MapEnum<FiskalyPaymentType>("payment_type", schema);
		options.MapEnum<CardKind>("card_kind", schema);
		options.MapEnum<VoucherKind>("voucher_kind", schema);
		options.MapEnum<OutstandingConcept>("outstanding_concept", schema);
		return options;
	}
}
