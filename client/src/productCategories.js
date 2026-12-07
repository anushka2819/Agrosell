export const PRODUCT_CATEGORIES = [
  {value: 'fruits', label: 'Fruits'},
  {value: 'vegetables', label: 'Vegetables'},
  {value: 'grains-flour', label: 'Grains & flour'},
  {value: 'pulses', label: 'Pulses & beans'},
  {value: 'spices', label: 'Spices'},
  {value: 'dairy', label: 'Dairy'},
  {value: 'seeds-nuts', label: 'Seeds & nuts'},
  {value: 'other', label: 'Other'},
];

export function getProductCategoryLabel(value) {
  return PRODUCT_CATEGORIES.find((category) => category.value === value)?.label || 'Other';
}
