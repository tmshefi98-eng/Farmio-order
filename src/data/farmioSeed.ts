import { DayRecord, FarmioStore, VegetableItem } from '../types/farmio';
import { getRelativeDateKey, getTodayKey } from '../utils/date';

export const SEED_VEGETABLES: VegetableItem[] = [
  { id: 'v-tomato', name: 'Tomato', malayalamName: 'തക്കാളി', defaultUnit: 'Box', defaultQty: 1 },
  { id: 'v-onion', name: 'Red Onion', malayalamName: 'സവാള', defaultUnit: 'KG', defaultQty: 10 },
  { id: 'v-shallot', name: 'Shallots', malayalamName: 'ചെറിയ ഉള്ളി', defaultUnit: 'KG', defaultQty: 5 },
  { id: 'v-potato', name: 'Potato', malayalamName: 'ഉരുളക്കിഴങ്ങ്', defaultUnit: 'KG', defaultQty: 10 },
  { id: 'v-chili', name: 'Green Chili', malayalamName: 'പച്ചമുളക്', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-garlic', name: 'Garlic', malayalamName: 'വെളുത്തുള്ളി', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-ginger', name: 'Ginger', malayalamName: 'ഇഞ്ചി', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-carrot', name: 'Carrot', malayalamName: 'കാരറ്റ്', defaultUnit: 'KG', defaultQty: 5 },
  { id: 'v-beans', name: 'Beans', malayalamName: 'ബീൻസ്', defaultUnit: 'KG', defaultQty: 3 },
  { id: 'v-cabbage', name: 'Cabbage', malayalamName: 'കാബേജ്', defaultUnit: 'KG', defaultQty: 5 },
  { id: 'v-cauliflower', name: 'Cauliflower', malayalamName: 'കോളിഫ്ലവർ', defaultUnit: 'PCS', defaultQty: 5 },
  { id: 'v-beetroot', name: 'Beetroot', malayalamName: 'ബീറ്റ്റൂട്ട്', defaultUnit: 'KG', defaultQty: 3 },
  { id: 'v-cucumber', name: 'Cucumber', malayalamName: 'വെള്ളരിക്ക', defaultUnit: 'KG', defaultQty: 5 },
  { id: 'v-okra', name: 'Okra', malayalamName: 'വെണ്ടയ്ക്ക', defaultUnit: 'KG', defaultQty: 3 },
  { id: 'v-brinjal', name: 'Brinjal', malayalamName: 'വഴുതന', defaultUnit: 'KG', defaultQty: 3 },
  { id: 'v-bittergourd', name: 'Bitter Gourd', malayalamName: 'പാവയ്ക്ക', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-snakegourd', name: 'Snake Gourd', malayalamName: 'പടവലങ്ങ', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-drumstick', name: 'Drumstick', malayalamName: 'മുരിങ്ങക്കായ', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-capsicum', name: 'Capsicum', malayalamName: 'കാപ്സിക്കം', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-lemon', name: 'Lemon', malayalamName: 'നാരങ്ങ', defaultUnit: 'KG', defaultQty: 2 },
  { id: 'v-coriander', name: 'Coriander', malayalamName: 'മല്ലിയില', defaultUnit: 'PCS', defaultQty: 10 },
  { id: 'v-curryleaf', name: 'Curry Leaves', malayalamName: 'കറിവേപ്പില', defaultUnit: 'PCS', defaultQty: 10 },
  { id: 'v-mint', name: 'Mint', malayalamName: 'പുതിനയില', defaultUnit: 'PCS', defaultQty: 5 },
  { id: 'v-spinach', name: 'Spinach', malayalamName: 'ചീര', defaultUnit: 'PCS', defaultQty: 6 },
  { id: 'v-pumpkin', name: 'Pumpkin', malayalamName: 'മത്തങ്ങ', defaultUnit: 'KG', defaultQty: 5 },
  { id: 'v-ashgourd', name: 'Ash Gourd', malayalamName: 'കുമ്പളങ്ങ', defaultUnit: 'KG', defaultQty: 4 },
  { id: 'v-yam', name: 'Elephant Yam', malayalamName: 'ചേന', defaultUnit: 'KG', defaultQty: 5 },
  { id: 'v-rawbanana', name: 'Raw Banana', malayalamName: 'വാഴക്കായ', defaultUnit: 'KG', defaultQty: 5 },
];

export function createInitialFarmioStore(): FarmioStore {
  const today = getTodayKey();
  const yesterday = getRelativeDateKey(-1);
  const now = Date.now();

  const todayRecord: DayRecord = {
    date: today,
    dayNote: 'Morning dispatch before 6:30 AM',
    updatedAt: now,
    photos: [],
    lines: [
      { id: 's-1', shop: 'Alavikuty', vegetable: 'Tomato', malayalamName: 'തക്കാളി', quantity: 2, unit: 'Box', source: 'manual', createdAt: now - 9000 },
      { id: 's-2', shop: 'Alavikuty', vegetable: 'Red Onion', malayalamName: 'സവാള', quantity: 20, unit: 'KG', source: 'manual', createdAt: now - 8800 },
      { id: 's-3', shop: 'Alavikuty', vegetable: 'Coriander', malayalamName: 'മല്ലിയില', quantity: 10, unit: 'PCS', source: 'manual', createdAt: now - 8600 },
      { id: 's-4', shop: 'AKR', vegetable: 'Tomato', malayalamName: 'തക്കാളി', quantity: 3, unit: 'Box', source: 'manual', createdAt: now - 8400 },
      { id: 's-5', shop: 'AKR', vegetable: 'Potato', malayalamName: 'ഉരുളക്കിഴങ്ങ്', quantity: 25, unit: 'KG', source: 'manual', createdAt: now - 8200 },
      { id: 's-6', shop: 'AKR', vegetable: 'Green Chili', malayalamName: 'പച്ചമുളക്', quantity: 3, unit: 'KG', source: 'manual', createdAt: now - 8000 },
      { id: 's-7', shop: 'New', vegetable: 'Red Onion', malayalamName: 'സവാള', quantity: 15, unit: 'KG', source: 'manual', createdAt: now - 7800 },
      { id: 's-8', shop: 'New', vegetable: 'Carrot', malayalamName: 'കാരറ്റ്', quantity: 8, unit: 'KG', source: 'manual', createdAt: now - 7600 },
      { id: 's-9', shop: 'Madeena', vegetable: 'Tomato', malayalamName: 'തക്കാളി', quantity: 2, unit: 'Box', source: 'manual', createdAt: now - 7400 },
      { id: 's-10', shop: 'Madeena', vegetable: 'Cauliflower', malayalamName: 'കോളിഫ്ലവർ', quantity: 6, unit: 'PCS', source: 'manual', createdAt: now - 7200 },
      { id: 's-11', shop: 'GPAS', vegetable: 'Potato', malayalamName: 'ഉരുളക്കിഴങ്ങ്', quantity: 15, unit: 'KG', source: 'manual', createdAt: now - 7000 },
      { id: 's-12', shop: 'GPAS', vegetable: 'Coriander', malayalamName: 'മല്ലിയില', quantity: 15, unit: 'PCS', source: 'manual', createdAt: now - 6800 },
      { id: 's-13', shop: 'Rotty', vegetable: 'Green Chili', malayalamName: 'പച്ചമുളക്', quantity: 2, unit: 'KG', source: 'manual', createdAt: now - 6600 },
      { id: 's-14', shop: 'Rotty', vegetable: 'Lemon', malayalamName: 'നാരങ്ങ', quantity: 4, unit: 'KG', source: 'manual', createdAt: now - 6400 },
      { id: 's-15', shop: 'Bonza', vegetable: 'Carrot', malayalamName: 'കാരറ്റ്', quantity: 5, unit: 'KG', source: 'manual', createdAt: now - 6200 },
      { id: 's-16', shop: 'Bonza', vegetable: 'Curry Leaves', malayalamName: 'കറിവേപ്പില', quantity: 10, unit: 'PCS', source: 'manual', createdAt: now - 6000 },
      { id: 's-17', shop: 'Retails', vegetable: 'Tomato', malayalamName: 'തക്കാളി', quantity: 1, unit: 'Box', source: 'manual', createdAt: now - 5800 },
      { id: 's-18', shop: 'Retails', vegetable: 'Red Onion', malayalamName: 'സവാള', quantity: 10, unit: 'KG', source: 'manual', createdAt: now - 5600 },
      { id: 's-19', shop: 'Retails', vegetable: 'Okra', malayalamName: 'വെണ്ടയ്ക്ക', quantity: 4, unit: 'KG', source: 'manual', createdAt: now - 5400 },
    ],
  };

  const yesterdayRecord: DayRecord = {
    date: yesterday,
    updatedAt: now - 86400_000,
    photos: [],
    lines: [
      { id: 'y-1', shop: 'Alavikuty', vegetable: 'Tomato', malayalamName: 'തക്കാളി', quantity: 2, unit: 'Box', source: 'manual', createdAt: now - 86400_000 },
      { id: 'y-2', shop: 'AKR', vegetable: 'Red Onion', malayalamName: 'സവാള', quantity: 20, unit: 'KG', source: 'manual', createdAt: now - 86300_000 },
      { id: 'y-3', shop: 'Madeena', vegetable: 'Carrot', malayalamName: 'കാരറ്റ്', quantity: 5, unit: 'KG', source: 'manual', createdAt: now - 86200_000 },
    ],
  };

  return {
    version: 2,
    days: {
      [today]: todayRecord,
      [yesterday]: yesterdayRecord,
    },
    vegetables: SEED_VEGETABLES,
  };
}
