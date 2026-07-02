export function getAdminPreviewItems<T>(items: T[], expanded: boolean, previewCount = 2): T[] {
  if (expanded) {
    return items;
  }

  return items.slice(0, previewCount);
}
