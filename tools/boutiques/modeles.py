"""Modèles 3D libres utilisés pour fabriquer les intérieurs et les objets de vitrine (rendus en image par Blender, jamais livrés tels quels).
   python3 tools/boutiques/modeles.py          -> télécharge dans /home/claude/raw/eq_boutiques/glb/ ce qui manque
Clé = 'Genre/numéro' (usdcraft, NVIDIA, Apache-2.0), 's:nom' (simready, NVIDIA, CC-BY-4.0), 'o:id' (objaverse-clean, CC-BY-4.0)."""
import json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
RAW, SORTIE = '/home/claude/raw/idx/', '/home/claude/raw/eq_boutiques/glb/'
DEPOT = {'u': 'usdcraft-glb', 's': 'simready-glb', 'o': 'objaverse-clean-glb'}
GENRES = {  # genre: variantes
 'Bistro Table': [1, 2, 3, 5, 6, 8, 9], 'Dining Table': [1, 2, 6, 10], 'Dining Chair': [1, 3, 4, 5, 8, 10], 'Folding Chair': [1, 2, 5], 'Stacking Banquet Chair': [5, 9], 'Swivel Bar Stool': [1, 4, 5, 10],
 'Commercial Espresso Machine': [3, 5], 'Commercial Coffee Grinder': [1, 10], 'Cash Register': [1, 8, 10], 'Refrigerated Display Case': [1, 2, 3, 5, 6, 8], 'Glass Display Counter': [1, 2, 5, 8, 9], 'Garment Rack': [1, 4, 8],
 'Garment Mannequin Torso': [2, 3, 4, 8, 10], 'Display Rack': [5, 8, 9, 10], 'Gondola Shelf': [1, 2, 5, 10], 'Pendant Light': [1, 2, 4, 7, 9, 10], 'Chandelier': [1, 2, 3], 'Wine Rack': [1, 5], 'Open Bookshelf': [1, 2, 4],
 'Eyewear Display Spinner': [3, 5, 10], 'Checkout Counter': [1, 8, 10], 'Bar Counter': [1, 6], 'Beer Tap': [2, 7], 'Reception Desk': [1, 7, 9], 'Commercial Refrigerator': [5], 'Commercial Pizza Oven': [3, 4], 'Restaurant Booth': [5, 7],
 'Armchair': [2, 3, 8], 'Accent Chair': [1, 2], 'Vase': [1, 2, 3, 5, 7, 8], 'Wall Mirror': [1, 2, 3, 8], 'Sofa': [3, 6, 10], 'Wine Bottle': [1, 2, 3, 4, 7], 'Library Shelving Unit': [1, 5], 'Display Cabinet': [1, 3, 9], 'Glass-Door Bookcase': [2, 8, 10],
 'China Cabinet': [1, 4, 5], 'Desk with Drawers': [2, 6, 10], 'Computer Desk': [2, 4], 'Computer Monitor': [2, 7], 'Laptop': [1, 2], 'Ergonomic Office Chair': [1, 4], 'Filing Cabinet': [1, 3], 'Picture Frame': [1, 3], 'Abstract Sculpture': [1, 3, 5, 6, 9],
 'Grandfather Clock': [1, 6], 'Mantel Clock': [1, 2], 'Table Lamp': [1, 2, 3, 5], 'Floor Lamp': [1, 3], 'ATM Machine': [1, 2], 'Acoustic Guitar': [1, 2, 3], 'Violin': [1, 4], 'Upright Piano': [1, 2], 'Saxophone': [1], 'Drum Kit': [1], 'Trumpet': [1],
 'Bicycle': [1, 3], 'Hard-Shell Suitcase': [1, 3], 'Planter Pot': [1, 4, 5, 7], 'Storage Basket': [1, 2, 3, 5], 'Tiered Fruit Basket': [5], 'Cake Stand': [1, 3, 5, 7], 'Cheese Dome': [1, 6], 'Console Table': [2, 7], 'Side Table': [1, 2],
 'Hotel Front Desk': [2, 10], 'Cube Storage Shelf': [2, 3], 'Sideboard Buffet': [1, 7], 'Chalkboard': [3, 7], 'Coffee Mug': [1, 4], 'Teacup with Saucer': [1, 2], 'Wine Glass': [1, 2], 'Dinner Plate': [1, 10], 'Deli Slicer': [7], 'Mailbox Bank': [1, 5],
 'Cheval Mirror': [1, 4], 'Wall Sconce': [1, 4], 'Record Player': [1], 'Globe': [5], "Banker's Desk Lamp": [1], 'Toy Train Set': [1, 8], 'Rocking Horse': [1], 'Plastic Crate': [1, 2], 'Vintage Radio': [1, 2], 'Hair Dryer': [7], 'Shoe Rack': [1],
 'Slatwall Display Panel': [1], 'Rotating Display Stand': [4, 6], 'Television': [1, 2], 'Ceiling Fan': [1], 'Hotel Luggage Rack': [1], 'Milk Can': [1], 'Kitchen Scale': [1, 2], 'Jewelry Box': [1], 'Wall Clock': [1, 2], 'Coffee Table': [1, 2], 'Baker\'s Rack': [1],
 'Teapot': [1, 2], 'Candle Holder': [1, 2], 'Decorative Bowl': [1, 2], 'Toy Robot Figure': [1], 'Dollhouse': [1], 'Chess Set': [1], 'Tote Bin': [1], 'Park Bench': [1], 'Magazine Rack': [1], 'Sneeze Guard': [1], 'Metronome': [1], 'Gramophone': [], 'Cocktail Shaker': [1],
 'Electric Keyboard with Stand': [1], 'Guitar Amplifier': [1], 'Cello': [], 'Toy Car': [1], 'Vanity Dressing Table': [1], 'Dental Chair': [1], 'Bathroom Sink': [1], 'Industrial Workbench': [1], 'Pegboard Tool Panel': [1], 'Coat Rack': [1], 'Umbrella Stand': [1], 'Brochure Stand': [1], 'Copier': [], 'Photocopier': [1],
}
SIM = ['food_prepared_baguette_%s01' % c for c in 'bcdef'] + ['food_prepared_croissant_%s01' % c for c in 'abcefg'] + ['food_prepared_bread_' + c for c in ('brioche_a01', 'farmerSourdough_a01', 'harvestBread_a01', 'multigrain_a01', 'panDiCasa_a01', 'sourdoughBatard_a01', 'sourdoughDeepScore_a01', 'scoredSpiral_a01', 'raisinRoll_a01', 'darkRye_a01', 'irishSoda_a01')] \
 + ['food_prepared_cake_%s01' % c for c in 'abcdefghi'] + ['food_prepared_cupcake_a01', 'food_prepared_cupcake_c01', 'food_prepared_waffle_a01', 'food_prepared_steak_c01', 'food_prepared_steak_h01', 'food_dairy_cheese_h01', 'food_dairy_cheese_i01', 'food_fish_blueTilapia_a01', 'food_fish_steelheadSalmon_a01'] \
 + ['food_processed_chocolate_%s01' % c for c in 'abcdefgh'] + ['food_processed_jam_a01', 'food_processed_jam_b01', 'food_processed_jam_c01', 'food_beverage_champagneBottle_a01', 'food_beverage_whiskyBottle_a01', 'food_beverage_whiskyBottle_b01', 'food_beverage_ginBottle_a01', 'food_beverage_rumBottle_a01'] \
 + ['food_produce_' + c for c in ('apple_b01', 'apple_c01', 'apple_grannySmith_a01', 'apple_redDelicous_a01', 'orange_a01', 'lemon_a00', 'lime_a01', 'pear_a01', 'pear_b01', 'peach_a01', 'tomato_a01', 'tomato_b01', 'eggplant_a01', 'zucchini_a01', 'freshCarrot_a01', 'freshCarrot_a02', 'bellPepper_a01', 'bellPepper_b01', 'bellPepper_c01', 'broccoli_b01', 'cucumber_a01', 'banana_bunch_a01', 'grape_a01', 'strawberry_a01', 'potato_a01', 'onion_a01', 'garlic_bulb_a01', 'mushroom_a01', 'kiwi_a00', 'bocChoy_a01', 'squash_a01')] \
 + ['decor_candle_%s01' % c for c in 'abcdefgh'] + ['lamp_ceiling_1m_rectangle_a01', 'accessory_eyeglasses_a01', 'dishware_glass_wine_a01', 'dishware_mug_coffee_a01']
OBJ = ['old-barber-chair-a200eda7', 'photoscanned-female-ankle-boots-81ff2193', 'mannequin-female-5e9898a1', 'old-shoes-c100d8b9', 'leather-books-608884fe', 'variety-of-books-9ecd80af', 'store-shelves-8406794e', 'flowers-with-the-vase-0f58352d', 'low-poly-fruits-v2-7032a06e', 'hangers-and-long-sleeve-shirt-14cc8198', 'men-s-casual-shirt-996c8d78', 'cheese-wedge-5167e6bb']
def lignes(f): return [json.loads(l) for l in open(RAW + f)]
def catalogue():
    out, n = {}, {}
    for d in lignes('usdcraft-glb.jsonl'):
        n[d['kind']] = n.get(d['kind'], 0) + 1; k = n[d['kind']]
        if k in GENRES.get(d['kind'], []): out[f"{d['kind']}/{k}"] = ('u', d)
    for d in lignes('simready-glb.jsonl'):
        if d['asset'] in SIM: out['s:' + d['asset']] = ('s', d)
    for d in lignes('objaverse-clean-glb.jsonl'):
        if d['id'] in OBJ: out['o:' + d['id']] = ('o', d)
    return out
def chemin(cle): return SORTIE + cle.replace('/', '_').replace(' ', '_').replace(':', '_').replace("'", '') + '.glb'
def tire(a):
    cle, (r, d) = a; p = chemin(cle)
    if os.path.exists(p): return 1
    for k in range(12):
        r2 = subprocess.run(['curl', '-sSL', '-m', '180', '-w', '%{http_code}', '-o', p + '.tmp', f"https://huggingface.co/datasets/codepawl/{DEPOT[r]}/resolve/main/{d['file_name']}"], capture_output=True, text=True)
        if r2.stdout == '200': os.rename(p + '.tmp', p); return 1
        time.sleep(4 * (k + 1))
    print('ÉCHEC', cle, r2.stdout); return 0
if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True); C = catalogue(); print(len(C), 'modèles')
    with ThreadPoolExecutor(6) as ex: print(sum(ex.map(tire, C.items())), 'présents')
