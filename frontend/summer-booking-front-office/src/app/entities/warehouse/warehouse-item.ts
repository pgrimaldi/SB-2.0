export class WarehouseItem {
  idArticle: string | null = null;
  name: string | null = null;
  totalQuantity: number | null = null;
  availableQuantity: number | null = null;
  lowStockThreshold: number | null = null;
  lowStockAlertEnabled = false;
}
