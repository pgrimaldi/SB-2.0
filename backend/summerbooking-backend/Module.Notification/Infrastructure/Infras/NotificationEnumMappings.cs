using Module.Notification.Domain.Enums;
using Npgsql;
using Npgsql.EntityFrameworkCore.PostgreSQL.Infrastructure;

namespace Module.Notification.Infrastructure.Infras;

/// <summary>
/// Enum nativi del modulo, in un solo elenco per runtime e design-time. Servono due registrazioni:
/// sul data source (per Npgsql) e nelle opzioni EF (altrimenti EF scrive l'enum come intero e
/// PostgreSQL risponde 42804). In coppia con <c>HasPostgresEnum</c> in <see cref="DbContext"/>.
/// </summary>
internal static class NotificationEnumMappings
{
	public static void Apply(NpgsqlDataSourceBuilder builder)
	{
		builder.MapEnum<NotificationChannel>("notification.channel");
		builder.MapEnum<DeliveryKind>("notification.delivery_kind");
		builder.MapEnum<NotificationSubjectType>("notification.subject_type");
		builder.MapEnum<RecipientType>("notification.recipient_type");
		builder.MapEnum<DeliveryStatus>("notification.delivery_status");
		builder.MapEnum<DeliveryProvider>("notification.delivery_provider");
		builder.MapEnum<SkipReason>("notification.skip_reason");
		builder.MapEnum<SmtpSecurity>("notification.smtp_security");
		builder.MapEnum<ClaimStatus>("notification.claim_status");
		builder.MapEnum<ClaimSourceChannel>("notification.claim_source_channel");
		builder.MapEnum<AutomationTriggerKind>("notification.automation_trigger_kind");
		builder.MapEnum<AutomationKind>("notification.automation_kind");
		builder.MapEnum<AutomationState>("notification.automation_state");
		builder.MapEnum<AutomationScheduleType>("notification.automation_schedule_type");
		builder.MapEnum<MarketingParentKind>("notification.marketing_parent_kind");
		builder.MapEnum<RecipientStatus>("notification.recipient_status");
		builder.MapEnum<RecipientSkipReason>("notification.recipient_skip_reason");
		builder.MapEnum<ListMemberSource>("notification.list_member_source");
		builder.MapEnum<ContactListOrigin>("notification.contact_list_origin");
		builder.MapEnum<MarketingConsentStatus>("notification.marketing_consent_status");
		builder.MapEnum<ConsentSource>("notification.consent_source");
		builder.MapEnum<CampaignState>("notification.campaign_state");
		builder.MapEnum<EventReminderOffset>("notification.event_reminder_offset");
		builder.MapEnum<ReminderStatus>("notification.reminder_status");
		builder.MapEnum<EventRepeatType>("notification.event_repeat_type");
		builder.MapEnum<EventRepeatUnit>("notification.event_repeat_unit");
		builder.MapEnum<NewsletterStatus>("notification.newsletter_status");
		builder.MapEnum<NewsletterSource>("notification.newsletter_source");
		builder.MapEnum<SuppressionReason>("notification.suppression_reason");
		builder.MapEnum<ChannelOrAll>("notification.channel_or_all");
		builder.MapEnum<NotificationMediaOrigin>("notification.media_origin");
		builder.MapEnum<NotificationMediaKind>("notification.media_kind");
		builder.MapEnum<PushPlatform>("notification.push_platform");
		builder.MapEnum<TemplateKind>("notification.template_kind");
		builder.MapEnum<TemplateChannel>("notification.template_channel");
		builder.MapEnum<InAppKind>("notification.inapp_kind");
		builder.MapEnum<InAppSubjectKind>("notification.inapp_subject_kind");
		builder.MapEnum<InAppVisibility>("notification.inapp_visibility");
		builder.MapEnum<StaffChannel>("notification.staff_channel");
		builder.MapEnum<NotificationKind>("notification.notification_kind");
	}

	public static NpgsqlDbContextOptionsBuilder Apply(NpgsqlDbContextOptionsBuilder options)
	{
		const string schema = DbContext.Schema;
		options.MapEnum<NotificationChannel>("channel", schema);
		options.MapEnum<DeliveryKind>("delivery_kind", schema);
		options.MapEnum<NotificationSubjectType>("subject_type", schema);
		options.MapEnum<RecipientType>("recipient_type", schema);
		options.MapEnum<DeliveryStatus>("delivery_status", schema);
		options.MapEnum<DeliveryProvider>("delivery_provider", schema);
		options.MapEnum<SkipReason>("skip_reason", schema);
		options.MapEnum<SmtpSecurity>("smtp_security", schema);
		options.MapEnum<ClaimStatus>("claim_status", schema);
		options.MapEnum<ClaimSourceChannel>("claim_source_channel", schema);
		options.MapEnum<AutomationTriggerKind>("automation_trigger_kind", schema);
		options.MapEnum<AutomationKind>("automation_kind", schema);
		options.MapEnum<AutomationState>("automation_state", schema);
		options.MapEnum<AutomationScheduleType>("automation_schedule_type", schema);
		options.MapEnum<MarketingParentKind>("marketing_parent_kind", schema);
		options.MapEnum<RecipientStatus>("recipient_status", schema);
		options.MapEnum<RecipientSkipReason>("recipient_skip_reason", schema);
		options.MapEnum<ListMemberSource>("list_member_source", schema);
		options.MapEnum<ContactListOrigin>("contact_list_origin", schema);
		options.MapEnum<MarketingConsentStatus>("marketing_consent_status", schema);
		options.MapEnum<ConsentSource>("consent_source", schema);
		options.MapEnum<CampaignState>("campaign_state", schema);
		options.MapEnum<EventReminderOffset>("event_reminder_offset", schema);
		options.MapEnum<ReminderStatus>("reminder_status", schema);
		options.MapEnum<EventRepeatType>("event_repeat_type", schema);
		options.MapEnum<EventRepeatUnit>("event_repeat_unit", schema);
		options.MapEnum<NewsletterStatus>("newsletter_status", schema);
		options.MapEnum<NewsletterSource>("newsletter_source", schema);
		options.MapEnum<SuppressionReason>("suppression_reason", schema);
		options.MapEnum<ChannelOrAll>("channel_or_all", schema);
		options.MapEnum<NotificationMediaOrigin>("media_origin", schema);
		options.MapEnum<NotificationMediaKind>("media_kind", schema);
		options.MapEnum<PushPlatform>("push_platform", schema);
		options.MapEnum<TemplateKind>("template_kind", schema);
		options.MapEnum<TemplateChannel>("template_channel", schema);
		options.MapEnum<InAppKind>("inapp_kind", schema);
		options.MapEnum<InAppSubjectKind>("inapp_subject_kind", schema);
		options.MapEnum<InAppVisibility>("inapp_visibility", schema);
		options.MapEnum<StaffChannel>("staff_channel", schema);
		options.MapEnum<NotificationKind>("notification_kind", schema);
		return options;
	}
}
