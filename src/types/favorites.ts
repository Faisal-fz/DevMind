// What toggleItemFavorite and toggleCollectionFavorite return: the stored value after the flip
export interface ToggleFavoriteResult {
  success: boolean;
  data?: { isFavorite: boolean };
  error?: string;
}
