namespace Shared.Contracts.Events;

/// <summary>
/// Pubblica un evento ai moduli interessati, passando dall'outbox del modulo (in-process oggi, broker domani).
/// Pubblicato dentro una transazione o prima del salvataggio, l'evento si salva insieme all'azione; pubblicato dopo,
/// si salva subito e si consegna nella stessa richiesta. Un gestore che fallisce viene ripreso piu' tardi: i gestori
/// devono poter ricevere due volte lo stesso <see cref="IIntegrationEvent.EventId"/>.
/// </summary>
public interface IIntegrationEventPublisher
{
	Task PublishAsync<TEvent>(TEvent @event, CancellationToken ct = default) where TEvent : IIntegrationEvent;
}

/// <summary>Gestore di un evento, registrato in DI dal modulo che lo consuma.</summary>
public interface IIntegrationEventHandler<in TEvent> where TEvent : IIntegrationEvent
{
	Task HandleAsync(TEvent @event, CancellationToken ct = default);
}
