import { fileLinkOf } from '../../../behaviours/files/file-link';
import { MapBackgroundImage } from '../../../entities/enums/map-background-image';
import { MapBackground } from '../../../entities/settings/map-configuration/map-settings';

const BACKGROUND_NAMES: readonly string[] = Object.values(MapBackgroundImage);

/** A name the frontend does not know, or an uploaded background, gives null. */
export function mapBackgroundNameOf(background: MapBackground | null | undefined): string | null {
  return background && !background.isCustom && background.name
    ? (BACKGROUND_NAMES.find((name) => name === background.name) ?? null)
    : null;
}

/** The uploaded background only from https or our own domain (`fileLinkOf`). */
export function mapBackgroundImageOf(
  background: MapBackground | null | undefined,
  origin: string,
): string | null {
  const name = mapBackgroundNameOf(background);
  const link = name
    ? `/assets/images/MapConfiguration_${name}.png`
    : background?.isCustom
      ? fileLinkOf(background.url, origin)
      : null;
  return link && `url("${link}")`;
}
