namespace Shared.Security;

/// <summary>
/// Permessi verificati dagli endpoint (policy <c>perm:&lt;codice&gt;</c>). La matrice ruolo→permessi è
/// in <see cref="RolePermissions"/>; il frontend la riceve da <c>GET /api/identity/me</c>.
/// </summary>
public static class Permissions
{
	public const string StaffManage = "staff.manage";
	public const string SecurityManage = "security.manage";
	public const string CustomersRead = "customers.read";
	public const string CustomersContacts = "customers.contacts";
	public const string CustomersWrite = "customers.write";
	public const string ContractsAccept = "contracts.accept";
	public const string AuditRead = "audit.read";
	public const string PlatformManage = "platform.manage";
	public const string CatalogRead = "catalog.read";
	public const string CatalogSettings = "catalog.settings";
	public const string CatalogPricing = "catalog.pricing";
	public const string InventoryRead = "inventory.read";
	public const string InventoryManage = "inventory.manage";
	public const string AgreementsManage = "agreements.manage";
	public const string RevenueManage = "revenue.manage";
	public const string BookingsRead = "bookings.read";
	public const string BookingsAmounts = "bookings.amounts";
	public const string BookingsList = "bookings.list";
	public const string BookingsPlanner = "bookings.planner";
	public const string BookingsWrite = "bookings.write";
	public const string BookingsMove = "bookings.move";
	public const string BookingsOnline = "bookings.online";
	public const string BookingsPricing = "bookings.pricing";
	public const string BookingsCheckIn = "bookings.checkin";
	public const string BookingsDelete = "bookings.delete";
	public const string BookingsCleanup = "bookings.cleanup";
	public const string PaymentsRecord = "payments.record";
	public const string PaymentsRefund = "payments.refund";
	public const string PaymentsVoid = "payments.void";
	public const string PaymentsRead = "payments.read";
	public const string PaymentsReminders = "payments.reminders";
	public const string PaymentsSettings = "payments.settings";
	public const string PaymentsStripe = "payments.stripe";
	public const string PaymentsLinks = "payments.links";
	public const string WalletUse = "wallet.use";
	public const string WalletManage = "wallet.manage";

	public static readonly IReadOnlyList<string> All =
	[
		StaffManage, SecurityManage, CustomersRead, CustomersContacts, CustomersWrite,
		ContractsAccept, AuditRead, PlatformManage,
		CatalogRead, CatalogSettings, CatalogPricing, InventoryRead, InventoryManage, AgreementsManage, RevenueManage,
		BookingsRead, BookingsList, BookingsPlanner, BookingsAmounts, BookingsWrite, BookingsMove, BookingsOnline, BookingsPricing, BookingsCheckIn, BookingsDelete, BookingsCleanup, PaymentsRecord, PaymentsRefund, PaymentsVoid,
		PaymentsRead, PaymentsReminders, PaymentsSettings, PaymentsStripe, PaymentsLinks, WalletUse, WalletManage,
	];

	public static string PolicyName(string permission) => $"perm:{permission}";
}
