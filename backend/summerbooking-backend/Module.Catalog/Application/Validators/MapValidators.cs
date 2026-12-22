using FluentValidation;
using Module.Catalog.Application.Dtos;
using Module.Catalog.Domain;
using Module.Catalog.Domain.Entities;
using Module.Catalog.Domain.Enums;
using Shared.Contracts.Errors;
using Shared.Utils;

namespace Module.Catalog.Application.Validators;

public sealed class SaveMapSettingsRequestValidator : AbstractValidator<SaveMapSettingsRequest>
{
	public SaveMapSettingsRequestValidator()
	{
		RuleFor(x => x.Rows).InclusiveBetween((short)1, MapLayout.MaxRows);
		RuleFor(x => x.Columns).InclusiveBetween((short)1, MapLayout.MaxColumns);
		RuleFor(x => x.TiltDegrees).InclusiveBetween((short)-MapLayout.MaxTiltDegrees, MapLayout.MaxTiltDegrees);
		RuleFor(x => x.BackgroundColor).Matches("^#[0-9A-Fa-f]{6}$").When(x => x.BackgroundColor is not null);
	}
}

/// <summary>Sfondo per nome: obbligatorio e fra quelli del catalogo.</summary>
public sealed class UpdateMapBackgroundRequestValidator : AbstractValidator<UpdateMapBackgroundRequest>
{
	public UpdateMapBackgroundRequestValidator()
	{
		RuleFor(x => x.BackgroundName).Cascade(CascadeMode.Stop)
			.NotEmpty()
			.Must(n => MapIconCodes.IsBackground(MapIconCodes.Normalize(n))).WithErrorCode(ValidationErrorCodes.Invalid);
	}
}

/// <summary>
/// Riquadro «Imposta reticolo». Un solo errore per campo e mai su un sotto-campo: le regole delle icone stanno
/// sull'oggetto dell'ombrellone e sulla lista degli articoli, così il gestionale sa sotto quale riga mostrarle.
/// </summary>
public sealed class UpdateMapConfigurationRequestValidator : AbstractValidator<UpdateMapConfigurationRequest>
{
	public UpdateMapConfigurationRequestValidator()
	{
		RuleFor(x => x.RowQuantity).Cascade(CascadeMode.Stop).NotNull().InclusiveBetween(1, (int)MapLayout.MaxRows);
		RuleFor(x => x.MaxRowItemQuantity).Cascade(CascadeMode.Stop).NotNull().InclusiveBetween(1, (int)MapLayout.MaxColumns);
		RuleFor(x => x.TiltDegrees).Cascade(CascadeMode.Stop).NotNull().InclusiveBetween(-(int)MapLayout.MaxTiltDegrees, MapLayout.MaxTiltDegrees);

		RuleFor(x => x.UmbrellaIcons)
			.Must(u => u is not null
				&& Allowed(u.FreeIcon, MapIconCodes.IsUmbrellaFree)
				&& Allowed(u.OccupiedIcon, MapIconCodes.IsUmbrellaOccupied))
			.WithErrorCode(ValidationErrorCodes.Invalid);

		RuleFor(x => x.CustomArticleIcons)
			.Must(a => a is not null
				&& a.Count == MapLayoutSpecialIcon.MaxVariant
				&& a.All(i => i is not null && i.Variant is >= 1 and <= MapLayoutSpecialIcon.MaxVariant)
				&& a.Select(i => i.Variant).Distinct().Count() == a.Count
				&& a.All(i => Allowed(i.FreeIcon, MapIconCodes.IsCustomArticleFree) && Allowed(i.OccupiedIcon, MapIconCodes.IsCustomArticleOccupied)))
			.WithErrorCode(ValidationErrorCodes.Invalid);
	}

	/// <summary>null = nessuna icona; altrimenti un nome ammesso per quella colonna.</summary>
	private static bool Allowed(string? name, Func<string?, bool> rule) => name is null || rule(MapIconCodes.Normalize(name));
}

public sealed class FillMapCellsRequestValidator : AbstractValidator<FillMapCellsRequest>
{
	/// <summary>Caselle o postazioni in una sola richiesta: al più tutta la griglia.</summary>
	public const int MaxCells = MapLayout.MaxRows * MapLayout.MaxColumns;

	public FillMapCellsRequestValidator()
	{
		RuleFor(x => x.Cells).NotEmpty().Must(c => c.Count <= MaxCells).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleFor(x => x.Cells).Must(c => c.Distinct().Count() == c.Count).WithErrorCode(ValidationErrorCodes.Invalid)
			.When(x => x.Cells is { Count: > 1 });
		RuleFor(x => x.SpotType).Must(c => Codes.TryParse<SpotType>(c, out _)).WithErrorCode(ValidationErrorCodes.Invalid);

		When(x => x.SpotType == Codes.Of(SpotType.BeachElement), () =>
		{
			RuleFor(x => x.BeachElementId).NotNull();
		}).Otherwise(() =>
		{
			RuleFor(x => x.FirstLabel).NotEmpty().MaximumLength(MapSpot.LabelMaxLength);
			// un'area senza massimo non ha limite di posti; per gli altri tipi il valore si ignora
			RuleFor(x => x.AreaSeatCount).GreaterThan((short)0)
				.When(x => x.AreaSeatCount is not null && Codes.TryParse<SpotType>(x.SpotType, out var type) && MapSpot.IsAreaType(type));
		});
	}
}

public sealed class UpdateMapSpotRequestValidator : AbstractValidator<UpdateMapSpotRequest>
{
	public UpdateMapSpotRequestValidator()
	{
		RuleFor(x => x.SpotType).Must(c => Codes.TryParse<SpotType>(c, out _)).WithErrorCode(ValidationErrorCodes.Invalid);

		When(x => x.SpotType == Codes.Of(SpotType.BeachElement), () =>
		{
			RuleFor(x => x.BeachElementId).NotNull();
		}).Otherwise(() =>
		{
			RuleFor(x => x.Label).NotEmpty().MaximumLength(MapSpot.LabelMaxLength);
			RuleFor(x => x.AreaSeatCount).GreaterThan((short)0).When(x => x.AreaSeatCount is not null);
		});
	}
}

public sealed class PlaceMapSpotsRequestValidator : AbstractValidator<PlaceMapSpotsRequest>
{
	public PlaceMapSpotsRequestValidator()
	{
		RuleFor(x => x.Items).NotEmpty().Must(i => i.Count <= FillMapCellsRequestValidator.MaxCells).WithErrorCode(ValidationErrorCodes.Invalid);
		RuleForEach(x => x.Items).ChildRules(item =>
		{
			item.RuleFor(i => i.RotationDegrees).Must(r => r is >= 0 and < 360 && r % MapSpot.RotationStep == 0)
				.WithErrorCode(ValidationErrorCodes.Invalid);
			item.RuleFor(i => i.OffsetX).InclusiveBetween((short)-MapSpot.MaxOffset, MapSpot.MaxOffset);
			item.RuleFor(i => i.OffsetY).InclusiveBetween((short)-MapSpot.MaxOffset, MapSpot.MaxOffset);
		});
	}
}
