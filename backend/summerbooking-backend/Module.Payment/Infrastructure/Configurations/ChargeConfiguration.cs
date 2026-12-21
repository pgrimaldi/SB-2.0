using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Module.Payment.Domain.Entities;
using Module.Payment.Domain.Enums;

namespace Module.Payment.Infrastructure.Configurations;

/// <summary>Mapping EF Core di <see cref="Charge"/> su payment.transaction_charges.</summary>
public sealed class ChargeConfiguration : IEntityTypeConfiguration<Charge>
{
	public void Configure(EntityTypeBuilder<Charge> builder)
	{
		builder.ToTable("transaction_charges", "payment", t => t.HasComment(
			"Pagamento online su Stripe: un PaymentIntent (incasso o blocco dell'importo) o, per la carta a garanzia, la carta " +
			"salvata in attesa del blocco. Il cliente paga amount + application_fee_amount; allo stabilimento va amount."));

		builder.HasKey(x => x.Id).HasName("pk_payment_transaction_charges");
		builder.Property(x => x.Id).UseIdentityAlwaysColumn();

		builder.Property(x => x.PublicId)
			.HasColumnName("public_id")
			.ValueGeneratedNever()
			.IsRequired()
			.HasComment("Id pubblico stabile, copiato cross-modulo (Fiskaly autoreceipt; URL gestionale).");

		builder.Property(x => x.PropertyId)
			.HasColumnName("property_id")
			.IsRequired()
			.HasComment("public_id di catalog.properties, copiato — nessuna FK cross-schema; stabilimento che incassa.");

		builder.Property(x => x.ConnectedAccountId)
			.HasColumnName("connected_account_id")
			.HasComment("Connected account su cui è avvenuto l'incasso; NULL per le righe paga-in-struttura.");

		builder.Property(x => x.StripeAccountIdSnapshot)
			.HasColumnName("stripe_account_id_snapshot")
			.HasMaxLength(32)
			.HasComment("Id acct_… congelato al momento dell'incasso, accanto alla FK viva connected_account_id (snapshot su entità mutabile).");

		builder.Property(x => x.ReservationPublicId)
			.HasColumnName("reservation_public_id")
			.HasComment("public_id di booking.booking_reservations, copiato — nessuna FK cross-schema; prenotazione pagata.");

		builder.Property(x => x.SubjectKind)
			.HasColumnName("subject_kind")
			.HasColumnType("payment.transaction_subject")
			.HasDefaultValueSql("'reservation'")
			.HasComment("Cosa si sta pagando: prenotazione con postazioni o di soli servizi.");

		builder.Property(x => x.PaymentType)
			.HasColumnName("payment_type")
			.HasColumnType("payment.online_payment_type")
			.HasDefaultValueSql("'pay_now'")
			.IsRequired()
			.HasComment("Modalità di pagamento online scelta: tutto subito, acconto+saldo, o paga in struttura.");

		builder.Property(x => x.SalesChannel)
			.HasColumnName("sales_channel")
			.HasColumnType("payment.sales_channel")
			.HasDefaultValueSql("'redirect_checkout'")
			.IsRequired()
			.HasComment("Canale di partenza del pagamento, determina il tasso di commissione applicato.");

		builder.Property(x => x.Status)
			.HasColumnName("status")
			.HasColumnType("payment.charge_status")
			.HasDefaultValueSql("'pending'")
			.IsRequired()
			.HasComment("Stato interno della transazione, derivato dallo stato Stripe.");

		builder.Property(x => x.StripeStatus)
			.HasColumnName("stripe_status")
			.HasMaxLength(40)
			.HasComment("Stato grezzo del PaymentIntent Stripe conservato verbatim, snapshot per diagnostica/riconciliazione.");

		builder.Property(x => x.StripePaymentIntentId)
			.HasColumnName("stripe_payment_intent_id")
			.HasMaxLength(255)
			.HasComment("Id del PaymentIntent Stripe; NULL per paga-in-struttura. 255 caratteri perche' puo' contenere anche " +
				"un Checkout Session id (\"cs_live_...\", 66+ caratteri) invece di un PaymentIntent id (\"pi_...\").");

		builder.Property(x => x.StripeChargeId)
			.HasColumnName("stripe_charge_id")
			.HasMaxLength(255)
			.HasComment("Id del Charge Stripe (ch_…) associato al PaymentIntent, usato per i rimborsi. 255: " +
				"stessa famiglia di id Stripe di StripePaymentIntentId sopra, stesso margine per coerenza.");

		builder.Property(x => x.GrossAmount)
			.HasColumnName("gross_amount")
			.HasColumnType("numeric(12,2)")
			.IsRequired()
			.HasComputedColumnSql("paid_amount + pending_amount + hold_amount", stored: true)
			.HasComment("Importo lordo dell'operazione (quanto paga il cliente) — colonna generata " +
				"(paid_amount + pending_amount + hold_amount). Sola lettura: la tabella e' " +
				"append/stato e i rimborsi sono righe di payment_transaction_refunds, non modifiche " +
				"di questa riga.");

		builder.Property(x => x.PaidAmount)
			.HasColumnName("paid_amount")
			.HasColumnType("numeric(12,2)")
			.HasDefaultValue(0m)
			.IsRequired()
			.HasComment("Importo effettivamente incassato (catturato).");

		builder.Property(x => x.HoldAmount)
			.HasColumnName("hold_amount")
			.HasColumnType("numeric(12,2)")
			.HasDefaultValue(0m)
			.IsRequired()
			.HasComment("Importo autorizzato con cattura manuale, fondi bloccati non ancora incassati.");

		builder.Property(x => x.PendingAmount)
			.HasColumnName("pending_amount")
			.HasColumnType("numeric(12,2)")
			.HasDefaultValue(0m)
			.IsRequired()
			.HasComment("Residuo ancora da pagare, senza fondi bloccati.");

		builder.Property(x => x.ApplicationFeeAmount)
			.HasColumnName("application_fee_amount")
			.HasColumnType("numeric(12,2)")
			.HasDefaultValue(0m)
			.IsRequired()
			.HasComment("Commissione di piattaforma trattenuta (Stripe Connect), calcolata server-side.");

		builder.Property(x => x.Currency)
			.HasColumnName("currency")
			.HasColumnType("char(3)")
			.HasDefaultValue("EUR")
			.IsRequired()
			.HasComment("Valuta ISO 4217 dell'operazione.");

		builder.Property(x => x.CustomerPublicId)
			.HasColumnName("customer_public_id")
			.HasComment("public_id di identity.customer_customers, copiato — nessuna FK cross-schema; cliente pagante.");

		builder.Property(x => x.OccurredAt)
			.HasColumnName("occurred_at")
			.HasDefaultValueSql("now()")
			.IsRequired()
			.HasComment("Data/ora dell'evento gateway (creazione PaymentIntent); decorrenza retention.");

		builder.Property(x => x.CapturedAt)
			.HasColumnName("captured_at")
			.HasComment("Quando l'hold è stato catturato.");

		builder.Property(x => x.CanceledAt)
			.HasColumnName("canceled_at")
			.HasComment("Quando la transazione è stata annullata.");

		builder.Property(x => x.StripeLegacyReference).HasColumnName("stripe_legacy_reference").HasMaxLength(255)
			.HasComment("Solo pagamenti migrati: riferimento Stripe che non e' un PaymentIntent (link plink_… o sessione cs_…); " +
				"il rimborso di questi pagamenti si fa a mano.");
		builder.Property(x => x.Amount)
			.HasColumnName("amount")
			.HasColumnType("numeric(12,2)")
			.HasDefaultValue(0m)
			.IsRequired()
			.HasComment("Importo che spetta allo stabilimento, senza la commissione di Summer Booking.");
		builder.Property(x => x.Routing)
			.HasColumnName("routing")
			.HasColumnType("payment.charge_routing")
			.HasDefaultValueSql("'destination'::payment.charge_routing")
			.IsRequired()
			.HasComment("destination = sulla piattaforma, girato allo stabilimento meno la commissione; direct = sul conto dello " +
				"stabilimento, senza commissione (esente). Serve per rimborsare nel modo giusto.");
		builder.Property(x => x.Channel)
			.HasColumnName("channel")
			.HasColumnType("payment.commission_channel")
			.HasDefaultValueSql("'beach_site'::payment.commission_channel")
			.IsRequired()
			.HasComment("Canale della commissione (spiaggia/servizi, sito/iframe, link).");
		builder.Property(x => x.IsDeposit).HasColumnName("is_deposit").HasDefaultValue(false).IsRequired()
			.HasComment("Acconto della prenotazione invece di saldo.");
		builder.Property(x => x.PaymentMethodType).HasColumnName("payment_method_type").HasMaxLength(40)
			.HasComment("Metodo usato dal cliente come lo chiama Stripe: card, paypal, klarna, satispay.");
		builder.Property(x => x.StripeCustomerId).HasColumnName("stripe_customer_id").HasMaxLength(255)
			.HasComment("Cliente Stripe della piattaforma che possiede la carta salvata.");
		builder.Property(x => x.StripePaymentMethodId).HasColumnName("stripe_payment_method_id").HasMaxLength(255)
			.HasComment("Carta salvata usata per il blocco della garanzia e per «Richiedi pagamento».");
		builder.Property(x => x.StripeSetupIntentId).HasColumnName("stripe_setup_intent_id").HasMaxLength(255)
			.HasComment("SetupIntent del salvataggio della carta a garanzia.");
		builder.Property(x => x.CustomerAccountId).HasColumnName("customer_account_id")
			.HasComment("public_id dell'account del cliente registrato (identity), per le carte salvate; nessuna FK.");
		builder.Property(x => x.HoldAt).HasColumnName("hold_at")
			.HasComment("Carta a garanzia: quando bloccare l'importo (2 giorni prima dell'inizio).");
		builder.Property(x => x.CaptureBefore).HasColumnName("capture_before")
			.HasComment("Il blocco sulla carta vale fino a questo momento (capture_before di Stripe).");
		builder.Property(x => x.ReleaseAt).HasColumnName("release_at")
			.HasComment("Il blocco si libera dopo questo momento se il gestore non lo trattiene.");
		builder.Property(x => x.RefundedAmount).HasColumnName("refunded_amount").HasColumnType("numeric(12,2)").HasDefaultValue(0m).IsRequired()
			.HasComment("Totale restituito al cliente con i rimborsi accettati.");
		builder.Property(x => x.FailureCode).HasColumnName("failure_code").HasMaxLength(100)
			.HasComment("Codice del rifiuto della banca o di Stripe.");
		builder.Property(x => x.RequestLinkId).HasColumnName("request_link_id")
			.HasComment("Link di pagamento da cui è partito il pagamento.");
		builder.Property(x => x.BookingNumberSnapshot).HasColumnName("booking_number_snapshot").HasMaxLength(40)
			.HasComment("Numero della prenotazione, copiato da Booking.");
		builder.Property(x => x.SpotLabelsSnapshot).HasColumnName("spot_labels_snapshot").HasMaxLength(500)
			.HasComment("Postazioni della prenotazione, copiate da Booking.");
		builder.Property(x => x.CustomerNameSnapshot).HasColumnName("customer_name_snapshot").HasMaxLength(200)
			.HasComment("Nome del cliente, copiato per il riepilogo delle commissioni.");
		builder.Property(x => x.CustomerEmailSnapshot).HasColumnName("customer_email_snapshot").HasMaxLength(254)
			.HasComment("Email del cliente per la ricevuta e le email del pagamento.");
		builder.Property(x => x.PropertyNameSnapshot).HasColumnName("property_name_snapshot").HasMaxLength(200)
			.HasComment("Nome dello stabilimento, copiato da Catalog per il riepilogo delle commissioni.");
		builder.Property(x => x.PropertyCitySnapshot).HasColumnName("property_city_snapshot").HasMaxLength(120)
			.HasComment("Città dello stabilimento, copiata da Catalog.");
		builder.Property(x => x.StayFrom).HasColumnName("stay_from").HasComment("Primo giorno della prenotazione.");
		builder.Property(x => x.StayTo).HasColumnName("stay_to").HasComment("Ultimo giorno della prenotazione.");
		builder.Property(x => x.Language).HasColumnName("language").HasMaxLength(5)
			.HasComment("Lingua del cliente per le email (codice di due lettere).");
		builder.Property(x => x.Version).IsRowVersion();

		builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Creazione della riga.");
		builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasDefaultValueSql("now()").IsRequired()
			.HasComment("Ultima modifica della riga.");
		builder.Property(x => x.DeletedAt).HasColumnName("deleted_at")
			.HasComment("Esposto per uniformità: la tabella è append/stato, non si soft-elimina (scrittura contabile, retention 10 anni).");

		builder.HasIndex(x => x.PublicId)
			.IsUnique()
			.HasDatabaseName("uq_payment_transaction_charges_public_id");

		builder.HasIndex(x => x.StripePaymentIntentId)
			.IsUnique()
			.HasFilter("stripe_payment_intent_id IS NOT NULL")
			.HasDatabaseName("uq_payment_transaction_charges_payment_intent");

		builder.HasIndex(x => x.ReservationPublicId)
			.HasDatabaseName("ix_payment_transaction_charges_reservation");

		builder.HasIndex(x => new { x.PropertyId, x.CreatedAt })
			.HasDatabaseName("ix_payment_transaction_charges_property_date");

		builder.HasIndex(x => new { x.PropertyId, x.Status })
			.HasFilter("status IN ('pending','authorized')")
			.HasDatabaseName("ix_payment_transaction_charges_status");

		builder.HasIndex(x => x.ConnectedAccountId)
			.HasDatabaseName("ix_payment_transaction_charges_connected_account");

		builder.HasIndex(x => x.HoldAt)
			.HasFilter("hold_at IS NOT NULL")
			.HasDatabaseName("ix_payment_transaction_charges_hold_due");

		builder.HasIndex(x => x.ReleaseAt)
			.HasFilter("status = 'authorized'")
			.HasDatabaseName("ix_payment_transaction_charges_release_due");

		builder.HasIndex(x => x.StripeSetupIntentId)
			.IsUnique()
			.HasFilter("stripe_setup_intent_id IS NOT NULL")
			.HasDatabaseName("uq_payment_transaction_charges_setup_intent");

		builder.HasIndex(x => new { x.CreatedAt, x.PropertyId })
			.HasFilter("status IN ('succeeded','partially_refunded','refunded')")
			.HasDatabaseName("ix_payment_transaction_charges_commission_report");

		builder.HasIndex(x => x.RequestLinkId)
			.HasDatabaseName("ix_payment_transaction_charges_request_link");

		builder.HasOne<PaymentRequestLink>()
			.WithMany()
			.HasForeignKey(x => x.RequestLinkId)
			.HasConstraintName("fk_payment_transaction_charges_request_link")
			.OnDelete(DeleteBehavior.Restrict);

		builder.HasOne(x => x.ConnectedAccount)
			.WithMany()
			.HasForeignKey(x => x.ConnectedAccountId)
			.HasConstraintName("fk_payment_transaction_charges_connected_account")
			.OnDelete(DeleteBehavior.Restrict);
	}
}
