using System.Reflection;
using System.Text.Json;
using Shared.Contracts.Events;

namespace BuildingBlocks.Infrastructure.Messaging;

/// <summary>
/// Tipi degli eventi fra moduli, letti dall'assembly dei contratti: servono a ricostruire un evento dal JSON
/// dell'outbox. Il nome salvato e' il nome completo del tipo, quindi rinominare o spostare un evento con
/// messaggi ancora in coda li rende illeggibili: prima si svuota la coda.
/// </summary>
public static class IntegrationEventTypes
{
	internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.General);

	private static readonly IReadOnlyDictionary<string, Type> ByName = typeof(IIntegrationEvent).Assembly
		.GetTypes()
		.Where(t => t is { IsAbstract: false, IsInterface: false } && typeof(IIntegrationEvent).IsAssignableFrom(t))
		.ToDictionary(t => t.FullName!, StringComparer.Ordinal);

	public static string NameOf(Type eventType) => eventType.FullName!;

	public static Type? Find(string name) => ByName.GetValueOrDefault(name);

	internal static string Serialize(IIntegrationEvent @event) => JsonSerializer.Serialize(@event, @event.GetType(), Json);

	internal static IIntegrationEvent? Deserialize(Type type, string payload)
		=> (IIntegrationEvent?)JsonSerializer.Deserialize(payload, type, Json);

	/// <summary>Il tipo del gestore di un evento: <c>IIntegrationEventHandler&lt;TEvent&gt;</c>.</summary>
	internal static Type HandlerType(Type eventType) => typeof(IIntegrationEventHandler<>).MakeGenericType(eventType);

	private static readonly MethodInfo HandleMethod = typeof(OutboxDelivery)
		.GetMethod(nameof(OutboxDelivery.InvokeTyped), BindingFlags.NonPublic | BindingFlags.Static)!;

	internal static Func<object, IIntegrationEvent, CancellationToken, Task> Invoker(Type eventType)
	{
		var method = HandleMethod.MakeGenericMethod(eventType);
		return (handler, @event, ct) => (Task)method.Invoke(null, [handler, @event, ct])!;
	}
}
