namespace Module.Booking.Domain.ValueObjects;

/// <summary>
/// Email e telefono di chi prenota online ridotti alla forma con cui si contano le prenotazioni dello stesso cliente. Più
/// severa della scheda cliente: spazi, maiuscole, trattini, prefisso internazionale e alias <c>nome+qualcosa@</c> non
/// devono bastare per sembrare un'altra persona.
/// </summary>
public static class OnlineContactKeys
{
	public const int EmailMaxLength = 180;
	public const int PhoneMaxLength = 40;

	public static string? Email(string? email)
	{
		if (string.IsNullOrWhiteSpace(email))
			return null;
		var value = email.Trim().ToLowerInvariant();
		var at = value.LastIndexOf('@');
		if (at > 0)
		{
			var plus = value.IndexOf('+');
			if (plus > 0 && plus < at)
				value = value[..plus] + value[at..];
		}
		return value.Length > EmailMaxLength ? value[..EmailMaxLength] : value;
	}

	/// <summary>Solo le cifre del numero, senza prefisso internazionale (lo stesso numero con o senza prefisso è lo stesso).</summary>
	public static string? Phone(string? phone)
	{
		if (string.IsNullOrWhiteSpace(phone))
			return null;
		var digits = new string(phone.Where(char.IsAsciiDigit).ToArray());
		if (digits.Length == 0)
			return null;
		return digits.Length > PhoneMaxLength ? digits[^PhoneMaxLength..] : digits;
	}
}
