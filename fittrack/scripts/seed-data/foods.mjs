// Starter food database. Values are per ONE serving as described, rounded.
// They are reference estimates, not lab values: home recipes, brands and portion sizes vary.
// Users can copy any item into their own editable database and correct it.

const USDA = 'USDA FoodData Central (rounded reference values)'
const RECIPE = 'Estimate for a typical South Indian home recipe (IFCT 2017-based); varies with oil and portion — edit to match yours'
const LABEL = 'Typical packaged-product label; check your brand'

const f = (name, category, serving, grams, kcal, p, c, fat, fibre, veg, source) =>
  ({ name, category, serving, grams, kcal, p, c, fat, fibre, veg, source })

export const foods = [
  // Breakfast
  f('Idli', 'breakfast', '1 medium idli (~40 g)', 40, 58, 2.0, 12.0, 0.2, 0.5, true, RECIPE),
  f('Plain dosa', 'breakfast', '1 medium dosa (~80 g)', 80, 133, 3.9, 22.0, 3.7, 1.0, true, RECIPE),
  f('Masala dosa', 'breakfast', '1 dosa with potato filling (~180 g)', 180, 300, 6.0, 45.0, 10.0, 3.5, true, RECIPE),
  f('Ven pongal', 'breakfast', '1 cup (~200 g)', 200, 280, 8.0, 40.0, 10.0, 2.0, true, RECIPE),
  f('Rava upma', 'breakfast', '1 cup (~200 g)', 200, 250, 6.0, 38.0, 8.0, 3.0, true, RECIPE),
  f('Rolled oats (dry)', 'breakfast', '40 g dry', 40, 152, 5.3, 27.1, 2.6, 4.0, true, USDA),
  f('Whole egg', 'protein', '1 large egg (~50 g)', 50, 72, 6.3, 0.4, 4.8, 0, false, USDA),
  f('Boiled egg', 'snack', '1 large egg (~50 g)', 50, 78, 6.3, 0.6, 5.3, 0, false, USDA),
  f('Egg white', 'protein', '1 large egg white (~33 g)', 33, 17, 3.6, 0.2, 0.1, 0, false, USDA),
  f('Toned milk', 'dairy', '1 glass (200 ml)', 200, 116, 6.2, 9.4, 6.0, 0, true, 'Indian toned milk (3% fat) label values; check your brand'),
  f('Banana', 'fruit', '1 medium (~118 g)', 118, 105, 1.3, 27.0, 0.4, 3.1, true, USDA),
  f('Coconut chutney', 'breakfast', '2 tbsp (~30 g)', 30, 60, 0.8, 2.5, 5.5, 1.5, true, RECIPE),
  f('Sambar', 'lunch', '1 cup (~200 g)', 200, 130, 6.0, 18.0, 4.0, 5.0, true, RECIPE),

  // Lunch / dinner
  f('Cooked white rice', 'grain', '1 cup cooked (~158 g)', 158, 205, 4.3, 44.5, 0.4, 0.6, true, USDA),
  f('Cooked brown rice', 'grain', '1 cup cooked (~195 g)', 195, 218, 4.5, 45.8, 1.6, 3.5, true, USDA),
  f('Rasam', 'lunch', '1 cup (~200 ml)', 200, 60, 2.0, 8.0, 2.0, 1.0, true, RECIPE),
  f('Vegetable poriyal (mixed)', 'lunch', '1 cup (~150 g)', 150, 120, 3.0, 12.0, 7.0, 4.0, true, RECIPE),
  f('Toor dal (cooked)', 'lunch', '1 cup (~200 g)', 200, 200, 12.0, 30.0, 3.0, 8.0, true, RECIPE),
  f('Curd (whole-milk yogurt)', 'dairy', '1 cup (~200 g)', 200, 122, 7.0, 9.4, 6.6, 0, true, USDA),
  f('Chicken breast (cooked, skinless)', 'protein', '100 g cooked', 100, 165, 31.0, 0, 3.6, 0, false, USDA),
  f('Chicken curry', 'lunch', '1 cup (~200 g)', 200, 300, 26.0, 8.0, 18.0, 2.0, false, RECIPE),
  f('Fish (cooked, lean)', 'protein', '100 g cooked', 100, 140, 25.0, 0, 4.0, 0, false, 'Approximate value for lean white fish (USDA/IFCT range); species varies'),
  f('Fish curry', 'lunch', '1 cup (~200 g)', 200, 220, 20.0, 6.0, 12.0, 1.5, false, RECIPE),
  f('Paneer', 'protein', '100 g', 100, 265, 18.3, 1.2, 20.8, 0, true, 'Typical full-fat paneer label values; low-fat paneer differs'),
  f('Paneer curry', 'dinner', '1 cup (~200 g)', 200, 360, 16.0, 10.0, 28.0, 2.0, true, RECIPE),
  f('Chapati (no ghee)', 'dinner', '1 medium (~40 g)', 40, 106, 3.1, 18.0, 2.5, 2.0, true, RECIPE),
  f('Soya chunks (dry)', 'protein', '30 g dry', 30, 104, 15.6, 9.9, 0.2, 3.9, true, LABEL),
  f('Chickpeas (boiled)', 'protein', '1 cup (~164 g)', 164, 269, 14.5, 45.0, 4.2, 12.5, true, USDA),
  f('Ghee', 'other', '1 tsp (~5 g)', 5, 45, 0, 0, 5.0, 0, true, USDA),

  // Snacks
  f('Groundnuts (roasted)', 'snack', '30 g (small handful)', 30, 176, 7.3, 6.4, 14.9, 2.4, true, USDA),
  f('Almonds', 'snack', '28 g (~23 almonds)', 28, 164, 6.0, 6.1, 14.2, 3.5, true, USDA),
  f('Greek yogurt (plain, non-fat)', 'dairy', '1 container (170 g)', 170, 100, 17.3, 6.1, 0.7, 0, true, USDA),
  f('Apple', 'fruit', '1 medium (~182 g)', 182, 95, 0.5, 25.0, 0.3, 4.4, true, USDA),
  f('Orange', 'fruit', '1 medium (~131 g)', 131, 62, 1.2, 15.4, 0.2, 3.1, true, USDA),
  f('Papaya', 'fruit', '1 cup cubes (~145 g)', 145, 62, 0.7, 15.7, 0.4, 2.5, true, USDA),
  f('Guava', 'fruit', '1 fruit (~55 g)', 55, 37, 1.4, 7.9, 0.5, 3.0, true, USDA),
  f('Peanut butter', 'snack', '2 tbsp (32 g)', 32, 190, 7.0, 7.0, 16.0, 2.0, true, LABEL),
  f('Whey protein', 'protein', '1 scoop (~30 g)', 30, 120, 24.0, 3.0, 1.5, 0, true, LABEL),
  f('Sundal (chana)', 'snack', '1 cup (~150 g)', 150, 210, 10.0, 30.0, 6.0, 9.0, true, RECIPE),
]
