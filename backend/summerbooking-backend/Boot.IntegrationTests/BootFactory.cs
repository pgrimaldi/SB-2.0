using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Boot.IntegrationTests;

/// <summary>
/// L'API avviata in memoria, in ambiente Development (Swagger attivo, chiavi JWT di sviluppo), senza i servizi in
/// background: i job e il dispatcher dell'outbox toccherebbero il database, che a questi test non serve.
/// </summary>
public sealed class BootFactory : WebApplicationFactory<Program>
{
	protected override void ConfigureWebHost(IWebHostBuilder builder)
	{
		builder.UseEnvironment(Environments.Development);
		builder.ConfigureServices(services =>
		{
			foreach (var hosted in services.Where(d => d.ServiceType == typeof(IHostedService)).ToList())
				services.Remove(hosted);
		});
	}
}

/// <summary>Confronto con un file approvato in <c>Snapshots/</c>; con <c>SB_UPDATE_SNAPSHOTS=1</c> il file si riscrive.</summary>
internal static class Snapshot
{
	private static readonly string Folder = Path.Combine(ProjectFolder(), "Snapshots");

	public static bool Updating => Environment.GetEnvironmentVariable("SB_UPDATE_SNAPSHOTS") == "1";

	public static void Match(string relativePath, string actual)
	{
		var path = Path.Combine(Folder, relativePath);
		actual = actual.Replace("\r\n", "\n");
		if (Updating)
		{
			Directory.CreateDirectory(Path.GetDirectoryName(path)!);
			File.WriteAllText(path, actual);
			return;
		}

		Assert.True(File.Exists(path),
			$"Manca lo snapshot {relativePath}. Rilanciare i test con SB_UPDATE_SNAPSHOTS=1 e rivedere il file prima di salvarlo.");
		var expected = File.ReadAllText(path).Replace("\r\n", "\n");
		if (expected != actual)
		{
			var (line, approved, current) = FirstDifferentLine(expected, actual);
			Assert.Fail($"{relativePath} e' cambiato (prima differenza alla riga {line}):\n" +
				$"  approvato: {approved}\n  attuale:   {current}\n" +
				"Se il cambiamento e' voluto, rilanciare con SB_UPDATE_SNAPSHOTS=1 e far rivedere il diff del file.");
		}
	}

	private static (int Line, string Approved, string Current) FirstDifferentLine(string expected, string actual)
	{
		var a = expected.Split('\n');
		var b = actual.Split('\n');
		for (var i = 0; i < Math.Max(a.Length, b.Length); i++)
		{
			var x = i < a.Length ? a[i] : "(fine file)";
			var y = i < b.Length ? b[i] : "(fine file)";
			if (x != y)
				return (i + 1, x.Trim(), y.Trim());
		}
		return (0, "", "");
	}

	private static string ProjectFolder()
	{
		var dir = new DirectoryInfo(AppContext.BaseDirectory);
		while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "Boot.IntegrationTests.csproj")))
			dir = dir.Parent;
		return dir?.FullName ?? throw new InvalidOperationException("Cartella del progetto di test non trovata");
	}
}
