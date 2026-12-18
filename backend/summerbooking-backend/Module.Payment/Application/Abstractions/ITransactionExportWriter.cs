using Module.Payment.Application.Dtos;
using Shared.Dtos;
using Shared.Localization;

namespace Module.Payment.Application.Abstractions;

/// <summary>File di «Transazioni» (Esporta e Stampa), con i testi nella lingua della richiesta.</summary>
public interface ITransactionExportWriter
{
	/// <param name="format">Uno di <see cref="TransactionExportFormats"/>.</param>
	TabularFile Write(IReadOnlyList<TransactionRowDto> rows, TransactionTotalsDto totals, string format, AppLanguage language, DateTime nowUtc);
}
