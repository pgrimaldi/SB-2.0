using Module.Catalog.Domain.Enums;

namespace Module.Catalog.Domain;

/// <summary>
/// Codici fissi delle icone che il gestionale fa scegliere: ognuno corrisponde a una riga del catalogo delle icone del suo
/// tipo (<c>catalog.service_type_icons.code</c>). Servizi orari e servizi usano gli stessi codici.
/// </summary>
public static class ServiceIconCodes
{
	public static readonly IReadOnlyList<string> Bar =
	[
		"Coffee", "Croissant", "Cocktail", "Juice", "Drink", "WaterBottle", "Beer", "Jam", "Cookie", "Macaron", "IceCream", "Cupcake",
		"RoomService", "Mug", "PizzaSlice", "Sandwich", "Cutlery", "Burger", "FastFood", "RiceBowl", "Cake", "Pancakes",
	];

	public static readonly IReadOnlyList<string> Normal =
	[
		"Surfing", "Surfboard", "Sailing", "Kitesurfing", "Volleyball", "Baseball", "Basketball", "Cricket", "SportsField", "Tennis", "Pool",
		"Locker", "Lock", "Cabin", "Shower", "Baby", "Accessible", "Parking", "Pets", "Motorcycle", "Bicycle",
	];

	/// <summary>I codici che valgono per un tipo di servizio.</summary>
	public static IReadOnlyList<string> For(ServiceSaleKind kind) => kind == ServiceSaleKind.Bar ? Bar : Normal;

	/// <summary>Tipi di icona in cui cercare un codice: i prezzi automatici usano quelli dei bar e dei servizi.</summary>
	public static IReadOnlyList<ServiceSaleKind> TypesFor(ServiceSaleKind? kind) => kind is { } k ? [k] : [ServiceSaleKind.Bar, ServiceSaleKind.Normal];

	public static bool IsKnown(ServiceSaleKind? kind, string code) => kind is { } k ? For(k).Contains(code) : Bar.Contains(code) || Normal.Contains(code);
}
