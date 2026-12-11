using System.Threading.RateLimiting;
using BuildingBlocks.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Shared.Contracts.Audit;
using Shared.Contracts.Errors;
using Shared.Contracts.Events;
using Shared.Localization;
using Shared.Security;
using Microsoft.AspNetCore.RateLimiting;

namespace Boot.Web;

/// <summary>
/// Autenticazione, autorizzazione e protezioni trasversali dell'host:
/// <list type="bullet">
///   <item><c>UserBearer</c>: utenti, default e fallback (tutto protetto se non dichiarato);</item>
///   <item><c>ApiBearer</c>: partner M2M, audience diverso, policy <c>ExternalApi</c>;</item>
///   <item><c>[AllowAnonymous]</c>: login, registrazione, contenuti pubblici, webhook (verificati con la firma).</item>
/// </list>
/// </summary>
public static class SecuritySetup
{
	public static IServiceCollection AddSummerBookingSecurity(this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
	{
		var jwt = configuration.GetSection(JwtOptions.Section).Get<JwtOptions>() ?? new JwtOptions();
		JwtConfigurationGuard.Validate(jwt, environment);

		services.AddHttpContextAccessor();
		services.AddScoped<HttpRequestUser>();
		services.AddScoped<ICurrentUser>(sp => sp.GetRequiredService<HttpRequestUser>());
		services.AddScoped<IRequestContext>(sp => sp.GetRequiredService<HttpRequestUser>());
		services.AddScoped<IRequestLanguage>(sp => sp.GetRequiredService<HttpRequestUser>());
		services.AddScoped<IIntegrationEventPublisher, InProcessEventPublisher>();
		services.AddScoped<IAuditTrail, AuditTrail>();

		// Anti-robot dei form pubblici: prova di lavoro (nessun servizio esterno) o Cloudflare Turnstile.
		var humanVerification = configuration.GetSection(HumanVerificationOptions.Section).Get<HumanVerificationOptions>() ?? new HumanVerificationOptions();
		// fuori dallo sviluppo la verifica spenta lascerebbe passare ogni robot senza che nessuno se ne accorga
		if (!environment.IsDevelopment() && !humanVerification.Enabled)
			throw new InvalidOperationException($"{HumanVerificationOptions.Section}:Enabled deve essere true in {environment.EnvironmentName}.");
		services.AddSingleton(humanVerification);
		services.AddMemoryCache();
		services.AddSingleton<ProofOfWorkHumanVerification>();
		services.AddSingleton<IHumanChallengeIssuer>(sp => sp.GetRequiredService<ProofOfWorkHumanVerification>());
		if (humanVerification.Provider == HumanVerificationOptions.Turnstile)
		{
			if (humanVerification.Enabled && string.IsNullOrEmpty(humanVerification.SecretKey))
				throw new InvalidOperationException($"{HumanVerificationOptions.Section}:SecretKey obbligatoria con Turnstile attivo.");
			services.AddHttpClient<IHumanVerification, TurnstileHumanVerification>(c => c.Timeout = TimeSpan.FromSeconds(10));
		}
		else
		{
			if (humanVerification.Enabled && string.IsNullOrEmpty(humanVerification.HmacKey))
				throw new InvalidOperationException($"{HumanVerificationOptions.Section}:HmacKey obbligatoria con la prova di lavoro attiva.");
			services.AddSingleton<IHumanVerification>(sp => sp.GetRequiredService<ProofOfWorkHumanVerification>());
		}

		services.AddAuthentication(AuthSchemes.UserBearer)
			.AddJwtBearer(AuthSchemes.UserBearer, o =>
			{
				o.MapInboundClaims = false;
				o.TokenValidationParameters = Parameters(jwt, jwt.UserAudience, jwt.UserKeys, "Jwt:UserKeys");
				o.Events = ProblemEvents();
				// i WebSocket del canale in tempo reale non mandano header: il token arriva in querystring
				o.Events.OnMessageReceived = context =>
				{
					if (context.Request.Path.StartsWithSegments("/hubs") && context.Request.Query["access_token"].FirstOrDefault() is { Length: > 0 } token)
						context.Token = token;
					return Task.CompletedTask;
				};
				// la firma non basta: il token dura a lungo e ruolo, stabilimento e revoche cambiano nel frattempo
				o.Events.OnTokenValidated = ValidateUserTokenAsync;
			})
			.AddJwtBearer(AuthSchemes.ApiBearer, o =>
			{
				o.MapInboundClaims = false;
				o.TokenValidationParameters = Parameters(jwt, jwt.ApiAudience, jwt.ApiKeys, "Jwt:ApiKeys");
				o.Events = ProblemEvents();
				o.Events.OnMessageReceived = context =>
				{
					// Contratti già in uso dai partner: header x-access-token (OfSale, Transactions) e
					// access_token in querystring (TeamSystem).
					if (string.IsNullOrEmpty(context.Request.Headers.Authorization))
					{
						context.Token = context.Request.Headers["x-access-token"].FirstOrDefault()
							?? (context.Request.Path.StartsWithSegments("/api/sb/teamsystem") ? context.Request.Query["access_token"].FirstOrDefault() : null);
					}
					return Task.CompletedTask;
				};
			});

		services.AddAuthorization(options =>
		{
			var userPolicy = new AuthorizationPolicyBuilder(AuthSchemes.UserBearer).RequireAuthenticatedUser().Build();
			options.DefaultPolicy = userPolicy;
			options.FallbackPolicy = userPolicy;

			options.AddPolicy(AuthPolicies.ExternalApi, p => p
				.AddAuthenticationSchemes(AuthSchemes.ApiBearer)
				.RequireAuthenticatedUser()
				.RequireClaim(AuthClaims.ClientId));

			foreach (var permission in Permissions.All)
			{
				options.AddPolicy(Permissions.PolicyName(permission), p => p
					.AddAuthenticationSchemes(AuthSchemes.UserBearer)
					.RequireAuthenticatedUser()
					.RequireAssertion(ctx => RolePermissions.Has(ctx.User.FindFirst(AuthClaims.Role)?.Value, permission)));
			}
		});

		services.AddRateLimiter(options =>
		{
			var permitPerMinute = configuration.GetValue("Auth:RateLimit:PermitPerMinute", 20);
			options.AddPolicy(RateLimitPolicies.Auth, context => RateLimitPartition.GetFixedWindowLimiter(
				context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
				_ => new FixedWindowRateLimiterOptions { PermitLimit = permitPerMinute, Window = TimeSpan.FromMinutes(1) }));
			// form pubblici (es. «Registra la tua struttura»): pochi invii per indirizzo IP
			var formsPer10Minutes = configuration.GetValue("Security:PublicForms:PermitPer10Minutes", 5);
			options.AddPolicy(RateLimitPolicies.PublicForms, context => RateLimitPartition.GetFixedWindowLimiter(
				context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
				_ => new FixedWindowRateLimiterOptions { PermitLimit = formsPer10Minutes, Window = TimeSpan.FromMinutes(10) }));
			// letture e calcoli pubblici (vetrina, preventivi, contatori): limite largo per IP, contro gli script
			var publicPerMinute = configuration.GetValue("Security:PublicApi:PermitPerMinute", 600);
			options.AddPolicy(RateLimitPolicies.PublicApi, context => RateLimitPartition.GetFixedWindowLimiter(
				context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
				_ => new FixedWindowRateLimiterOptions { PermitLimit = publicPerMinute, Window = TimeSpan.FromMinutes(1) }));
			// prenotazioni online: per IP e per stabilimento (lo slug della rotta), così uno script non occupa la spiaggia
			var bookingsPer10Minutes = configuration.GetValue("Security:OnlineBooking:PermitPer10Minutes", 10);
			options.AddPolicy(RateLimitPolicies.OnlineBooking, context => RateLimitPartition.GetFixedWindowLimiter(
				$"{context.Connection.RemoteIpAddress}|{context.Request.RouteValues["slug"]}",
				_ => new FixedWindowRateLimiterOptions { PermitLimit = bookingsPer10Minutes, Window = TimeSpan.FromMinutes(10) }));
			// token dei partner: per IP; il blocco del singolo client dopo i fallimenti è in Identity
			var partnerPerMinute = configuration.GetValue("Security:PartnerToken:PermitPerMinute", 10);
			options.AddPolicy(RateLimitPolicies.PartnerToken, context => RateLimitPartition.GetFixedWindowLimiter(
				context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
				_ => new FixedWindowRateLimiterOptions { PermitLimit = partnerPerMinute, Window = TimeSpan.FromMinutes(1) }));
			options.OnRejected = (context, _) =>
			{
				var http = context.HttpContext;
				var policy = http.GetEndpoint()?.Metadata.GetMetadata<EnableRateLimitingAttribute>()?.PolicyName ?? "unknown";
				http.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Security").LogWarning(SecurityEvents.LogTemplate,
					policy == RateLimitPolicies.OnlineBooking ? SecurityEvents.OnlineBookingLimited : SecurityEvents.RateLimited,
					$"policy={policy} ip={http.Connection.RemoteIpAddress} path={http.Request.Path}");
				return new ValueTask(ProblemDetailsWriter.WriteAsync(http, StatusCodes.Status429TooManyRequests, CommonErrorCodes.TooManyRequests));
			};
		});

		var origins = configuration.GetSection("Auth:AllowedOrigins").Get<string[]>() ?? [];
		services.AddCors(options => options.AddDefaultPolicy(p =>
		{
			if (origins.Length > 0)
				p.WithOrigins(origins).AllowCredentials().AllowAnyHeader().AllowAnyMethod();
		}));

		// letto qui e non dentro Configure: una configurazione sbagliata deve fermare l'avvio, non la prima richiesta
		var trustForwardedHeaders = configuration.GetValue("Hosting:TrustForwardedHeaders", false);
		var trustedProxyNetworks = trustForwardedHeaders ? ForwardedHeadersGuard.TrustedNetworks(configuration) : [];
		services.Configure<ForwardedHeadersOptions>(options =>
		{
			options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
			// Dietro il proxy (VPC Link, load balancer) l'IP del client arriva in X-Forwarded-For. Ci si fida dell'header
			// solo se la richiesta arriva da una delle reti del proxy: chi raggiunge l'host per altre strade non può
			// scegliersi l'IP con cui vengono contati i limiti e scritto il registro.
			if (trustForwardedHeaders)
			{
				options.KnownIPNetworks.Clear();
				options.KnownProxies.Clear();
				foreach (var network in trustedProxyNetworks)
					options.KnownIPNetworks.Add(network);
			}
			else
			{
				// Senza fiducia gli header si ignorano del tutto. Non basta svuotare gli elenchi dei proxy: elenchi vuoti per
				// ASP.NET vogliono dire «qualunque proxy», e il default ammette comunque il loopback.
				options.ForwardedHeaders = ForwardedHeaders.None;
			}
		});

		return services;
	}

	private static TokenValidationParameters Parameters(JwtOptions jwt, string audience, IEnumerable<JwtKey> keys, string section) => new()
	{
		ValidIssuer = jwt.Issuer,
		ValidAudience = audience,
		IssuerSigningKeys = keys.Where(k => !string.IsNullOrWhiteSpace(k.Key))
			.Select(k => new SymmetricSecurityKey(Convert.FromBase64String(k.Key)) { KeyId = k.Kid })
			.ToArray() is { Length: > 0 } built ? built : throw new InvalidOperationException($"{section}: nessuna chiave configurata."),
		ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
		ClockSkew = TimeSpan.FromSeconds(jwt.ClockSkewSeconds),
		NameClaimType = AuthClaims.Subject,
		RoleClaimType = AuthClaims.Role,
	};

	/// <summary>
	/// Confronta il token utente con lo stato attuale dell'account (anche di chi impersona). Il rifiuto passa da
	/// <c>OnChallenge</c> e produce il solito 401 in Problem Details.
	/// </summary>
	private static async Task ValidateUserTokenAsync(TokenValidatedContext context)
	{
		var principal = context.Principal;
		var issuedAt = context.SecurityToken is JsonWebToken jwt && jwt.TryGetPayloadValue<long>(JwtRegisteredClaimNames.Iat, out var iat)
			? DateTimeOffset.FromUnixTimeSeconds(iat)
			: (DateTimeOffset?)null;
		if (principal is null || issuedAt is null || !Guid.TryParse(principal.FindFirst(AuthClaims.Subject)?.Value, out var userId))
		{
			context.Fail("Token senza soggetto o data di emissione.");
			return;
		}

		Guid? propertyId = Guid.TryParse(principal.FindFirst(AuthClaims.PropertyId)?.Value, out var property) ? property : null;
		var validator = context.HttpContext.RequestServices.GetRequiredService<Module.Identity.IAccessTokenValidator>();
		var ct = context.HttpContext.RequestAborted;

		if (!await validator.IsValidAsync(userId, principal.FindFirst(AuthClaims.Role)?.Value, propertyId, issuedAt.Value, ct))
		{
			context.Fail("Token non più valido per l'account.");
			return;
		}

		if (ActorClaim.ReadSubject(principal.FindFirst(AuthClaims.Actor)?.Value) is { } impersonator
			&& !await validator.IsImpersonatorValidAsync(impersonator, issuedAt.Value, ct))
			context.Fail("Token di impersonazione non più valido.");
	}

	/// <summary>401 e 403 nello stesso formato degli altri errori, invece del corpo vuoto di default.</summary>
	private static JwtBearerEvents ProblemEvents() => new()
	{
		OnChallenge = async context =>
		{
			context.HandleResponse();
			await ProblemDetailsWriter.WriteAsync(context.HttpContext, StatusCodes.Status401Unauthorized, CommonErrorCodes.Unauthenticated);
		},
		OnForbidden = context => ProblemDetailsWriter.WriteAsync(context.HttpContext, StatusCodes.Status403Forbidden, CommonErrorCodes.Forbidden),
	};
}
