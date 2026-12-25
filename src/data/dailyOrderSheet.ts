import { OrderUnit, SHOPS } from '../types/farmio';

export const DAILY_SHEET_SHOPS = [...SHOPS] as const;

export interface DailySheetVegetableSpec {
  name: string;
  defaultUnit: OrderUnit;
  aliases: readonly string[];
}

/**
 * Exact 60 vegetable rows required for the Daily Order Sheet.
 * Preserve exact spelling, casing, and order — never abbreviate or rename.
 */
export const DAILY_SHEET_VEGETABLES: readonly DailySheetVegetableSpec[] = [
  { name: 'onion', defaultUnit: 'KG', aliases: ['red onion', 'big onion', 'savala', 'സവാള', 'ഉള്ളി'] },
  { name: 'tomato', defaultUnit: 'Box', aliases: ['thakkali', 'തക്കാളി'] },
  { name: 'potato', defaultUnit: 'KG', aliases: ['urulakizhangu', 'urulakkizhangu', 'ഉരുളക്കിഴങ്ങ്'] },
  { name: 'green chili', defaultUnit: 'KG', aliases: ['green chilli', 'chilli', 'chili', 'pachamulaku', 'പച്ചമുളക്'] },
  { name: 'ginger', defaultUnit: 'KG', aliases: ['inji', 'ഇഞ്ചി'] },
  { name: 'garlic', defaultUnit: 'KG', aliases: ['veluthulli', 'വെളുത്തുള്ളി'] },
  { name: 'Corot', defaultUnit: 'KG', aliases: ['carrot', 'carot', 'karot', 'കാരറ്റ്'] },
  { name: 'lemon', defaultUnit: 'KG', aliases: ['lime', 'naranga', 'നാരങ്ങ'] },
  { name: 'curry leaves', defaultUnit: 'PCS', aliases: ['curry leaf', 'curryleaf', 'kariveppila', 'കറിവേപ്പില'] },
  { name: 'Air bindi', defaultUnit: 'KG', aliases: [] },
  { name: 'kovakka', defaultUnit: 'KG', aliases: ['ivy gourd', 'കോവയ്ക്ക'] },
  { name: 'chow-chow', defaultUnit: 'KG', aliases: ['chayote', 'chow chow'] },
  { name: 'Small onion', defaultUnit: 'KG', aliases: ['shallots', 'shallot', 'cheriya ulli', 'ചെറിയ ഉള്ളി'] },
  { name: 'dramstic', defaultUnit: 'KG', aliases: ['drumstick', 'muringakkaya', 'മുരിങ്ങക്കായ'] },
  { name: 'flowers', defaultUnit: 'PCS', aliases: ['cauliflower', 'flower', 'കോളിഫ്ലവർ'] },
  { name: 'kass', defaultUnit: 'KG', aliases: [] },
  { name: 'cucumber', defaultUnit: 'KG', aliases: ['vellarikka', 'വെള്ളരിക്ക'] },
  { name: 'koosa', defaultUnit: 'KG', aliases: ['zucchini', 'marrow'] },
  { name: 'cos', defaultUnit: 'KG', aliases: ['cabbage', 'കാബേജ്'] },
  { name: 'B chilli', defaultUnit: 'KG', aliases: ['bajji chilli', 'bajji chili'] },
  { name: 'Iceberg', defaultUnit: 'KG', aliases: ['iceberg lettuce'] },
  { name: 'capsicum', defaultUnit: 'KG', aliases: ['green capsicum', 'കാപ്സിക്കം'] },
  { name: 'Red capsicum', defaultUnit: 'KG', aliases: [] },
  { name: 'coriander', defaultUnit: 'PCS', aliases: ['coriander leaves', 'malliyila', 'മല്ലിയില'] },
  { name: 'mint', defaultUnit: 'PCS', aliases: ['mint leaves', 'pudina', 'പുതിനയില'] },
  { name: 'sp.onion', defaultUnit: 'PCS', aliases: ['spring onion', 'sp onion'] },
  { name: 'palac', defaultUnit: 'PCS', aliases: ['palak', 'spinach', 'cheera', 'ചീര', 'പാലക്'] },
  { name: 'beetroot', defaultUnit: 'KG', aliases: ['beet root', 'ബീറ്റ്റൂട്ട്'] },
  { name: 'watermelon', defaultUnit: 'KG', aliases: [] },
  { name: 'Banana leaf', defaultUnit: 'PCS', aliases: ['vazhayila', 'വാഴയില'] },
  { name: 'egg', defaultUnit: 'PCS', aliases: ['mutta', 'മുട്ട'] },
  { name: 'mango', defaultUnit: 'KG', aliases: [] },
  { name: 'orange', defaultUnit: 'KG', aliases: [] },
  { name: 'avocado', defaultUnit: 'KG', aliases: [] },
  { name: 'YB', defaultUnit: 'KG', aliases: [] },
  { name: 'pineapple', defaultUnit: 'KG', aliases: [] },
  { name: 'Bananna', defaultUnit: 'KG', aliases: ['banana', 'raw banana', 'green banana', 'വാഴക്കായ'] },
  { name: 'grapes', defaultUnit: 'KG', aliases: [] },
  { name: 'yam', defaultUnit: 'KG', aliases: ['elephant yam', 'chena', 'ചേന'] },
  { name: 'coconut', defaultUnit: 'PCS', aliases: ['thenga', 'തേങ്ങ'] },
  { name: 'karala', defaultUnit: 'KG', aliases: ['karela', 'bitter gourd', 'bittergourd', 'പാവയ്ക്ക'] },
  { name: 'curry', defaultUnit: 'KG', aliases: [] },
  { name: 'varavu', defaultUnit: 'KG', aliases: [] },
  { name: 'bindi', defaultUnit: 'KG', aliases: ['okra', 'bhindi', 'bhendi', 'lady finger', 'വെണ്ടയ്ക്ക'] },
  { name: 'payar', defaultUnit: 'KG', aliases: ['long beans', 'പയർ'] },
  { name: 'baigon', defaultUnit: 'KG', aliases: ['brinjal', 'baingan', 'eggplant', 'വഴുതന'] },
  { name: 'GT', defaultUnit: 'KG', aliases: [] },
  { name: 'GB', defaultUnit: 'KG', aliases: [] },
  { name: 'mooli', defaultUnit: 'KG', aliases: ['radish', 'മുള്ളങ്കി'] },
  { name: 'thoori', defaultUnit: 'KG', aliases: ['ridge gourd', 'turai'] },
  { name: 'beens', defaultUnit: 'KG', aliases: ['beans', 'bean', 'french beans', 'ബീൻസ്'] },
  { name: 'kadhu', defaultUnit: 'KG', aliases: ['bottle gourd', 'kaddu', 'churakka', 'ചുരയ്ക്ക'] },
  { name: 'Aravi', defaultUnit: 'KG', aliases: ['arbi', 'taro', 'taro root', 'ചേമ്പ്'] },
  { name: 'Green papaya', defaultUnit: 'KG', aliases: ['raw papaya'] },
  { name: 'elavan', defaultUnit: 'KG', aliases: ['ash gourd', 'ashgourd', 'kumbalanga', 'കുമ്പളങ്ങ'] },
  { name: 'mathan', defaultUnit: 'KG', aliases: ['pumpkin', 'mathanga', 'മത്തങ്ങ'] },
  { name: 'vellari', defaultUnit: 'KG', aliases: ['yellow cucumber', 'വെള്ളരി'] },
  { name: 'mix veg', defaultUnit: 'KG', aliases: ['mixed veg', 'mixed vegetables'] },
  { name: 'G mango', defaultUnit: 'KG', aliases: ['green mango', 'raw mango'] },
  { name: 'w.onion', defaultUnit: 'KG', aliases: ['white onion', 'w onion'] },
] as const;
