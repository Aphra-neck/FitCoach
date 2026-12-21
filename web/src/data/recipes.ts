import { FOODS } from './index';
import type { Food } from '../types';

export type Scene = 'home' | 'canteen' | 'takeout' | 'quick';
export type MealTag = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Role = 'staple' | 'protein' | 'vegetable' | 'fruit' | 'drink' | 'nuts' | 'mixed';
export const SCENES: {id:Scene;name:string;hint:string}[] = [
  {id:'home',name:'自己做饭',hint:'家常做法与原料，顺手备两顿'},
  {id:'canteen',name:'食堂',hint:'按窗口搭配，菜和主食分开选'},
  {id:'takeout',name:'外卖',hint:'常见店型与点单备注'},
  {id:'quick',name:'便利速食',hint:'超市成品、即食与简单加热'},
];
export const AVOID_OPTIONS = [
  {id:'pork',name:'猪肉'}, {id:'milk',name:'乳制品'}, {id:'egg',name:'鸡蛋'},
  {id:'soy',name:'大豆'}, {id:'wheat',name:'小麦'}, {id:'fish',name:'鱼'},
  {id:'shellfish',name:'虾及贝类'}, {id:'peanut',name:'花生'}, {id:'nut',name:'坚果'},
] as const;
export type Avoid = typeof AVOID_OPTIONS[number]['id'];
const FOOD_TAGS: Record<string,Avoid[]> = {
  pork_loin:['pork'],milk_whole:['milk'],milk_skim:['milk'],yogurt_plain:['milk'],
  egg:['egg'],egg_white:['egg'],soy_milk:['soy'],tofu_firm:['soy'],tofu_soft:['soy'],tofu_dried:['soy'],
  steamed_bun:['wheat'],bread_whole:['wheat'],bread_white:['wheat'],noodles_dry:['wheat'],buckwheat_noodle:['wheat'],
  salmon:['fish'],basa_fish:['fish'],tuna_can:['fish'],shrimp:['shellfish'],peanut_butter:['peanut'],peanuts:['peanut'],walnut:['nut'],almonds:['nut'],
};
export interface Ingredient {food:Food;grams:number}
export interface Recipe {
  id:string;name:string;role:Role;unit:string;ingredients:Ingredient[];steps:string[];
  scenes:Scene[];slots:MealTag[];min:number;max:number;step:number;avoidTags:Avoid[];
}
export interface Menu {id:string;name:string;kind:'breakfast'|'main'|'snack';scenes:Scene[];dishes:string[];order:string}
const all:Scene[]=['home','canteen','takeout','quick'];
const mainScenes:Scene[]=['home','canteen','takeout'];
const mains:MealTag[]=['lunch','dinner'];
const every:MealTag[]=['breakfast','lunch','dinner','snack'];
type IngredientInput = [string,number];
function recipe(id:string,name:string,role:Role,unit:string,raw:IngredientInput[],steps:string[],options:Partial<Pick<Recipe,'scenes'|'slots'|'min'|'max'|'step'>>={}):Recipe {
  const ingredients=raw.map(([foodId,grams])=>{
    const food=FOODS.find(f=>f.id===foodId);
    if(!food)throw new Error(`Unknown recipe ingredient ${foodId}`);
    return {food,grams};
  });
  const fixed=['fruit','nuts','vegetable'].includes(role);
  return {id,name,role,unit,ingredients,steps,scenes:mainScenes,slots:mains,min:fixed?1:0.5,max:role==='staple'?3:fixed?1.5:2,step:0.5,
    ...options,avoidTags:[...new Set(raw.flatMap(([foodId])=>FOOD_TAGS[foodId]??[]))]};
}
const ready={scenes:all};
const anytime={scenes:all,slots:every};
export const RECIPES: Recipe[] = [
  recipe('rice','米饭','staple','小碗（熟饭 150 g）',[['rice_cooked',150]],['将米饭盛入小碗，份量按熟重估算。'],ready),
  recipe('bun','馒头','staple','个（成品约 80 g）',[['steamed_bun',80]],['馒头蒸热，按成品重量估算。'],{...anytime,min:1,max:3,step:1}),
  recipe('bread','全麦吐司','staple','份（约 2 片、60 g）',[['bread_whole',60]],['查看包装全谷物含量及每份重量，直接吃或烤热。'],anytime),
  recipe('oats','牛奶燕麦碗','mixed','碗（燕麦干重 50 g）',[['oats',50],['milk_whole',250]],['即食燕麦按包装说明用热牛奶泡熟，普通燕麦需煮熟。'],{...anytime,slots:['breakfast','snack'],min:1,max:1.5}),
  recipe('soy_oats','豆浆燕麦碗','mixed','碗（燕麦干重 50 g）',[['oats',50],['soy_milk',250]],['使用已煮熟的无糖豆浆，加入即食燕麦，按包装说明泡熟。'],{...anytime,slots:['breakfast','snack'],min:1,max:1.5}),
  recipe('congee','小米粥','staple','碗（小米干重 40 g）',[['millet',40]],['小米加水煮成粥，成品体积随加水量变化。'],{slots:['breakfast'],min:1,max:2,step:1}),
  recipe('plain_congee','白粥','staple','碗（成品约 250 g）',[['rice_congee',250]],['成品粥浓稠度有差异，搭配蛋或豆制品一起安排。'],{...anytime,slots:['breakfast'],min:1,max:2,step:1}),
  recipe('sweet','蒸红薯','staple','根（原料可食部约 150 g）',[['sweet_potato',150]],['红薯蒸熟或购买原味成品，去皮后的重量会随含水量变化。'],anytime),
  recipe('corn','蒸玉米','staple','段（玉米粒约 100 g）',[['corn',100]],['玉米蒸熟，估算玉米粒的可食部，重量不含玉米芯。'],anytime),
  recipe('egg','水煮蛋','protein','个（去壳可食部约 50 g）',[['egg',50]],['鸡蛋煮至蛋白蛋黄凝固，去壳食用。'],{...anytime,min:1,max:2,step:1}),
  recipe('egg_cup','蒸蛋羹','protein','碗（约 2 个蛋）',[['egg',100]],['鸡蛋加温水打匀，蒸至完全凝固，不另加油。'],{slots:['breakfast','lunch','dinner'],min:0.5,max:1.5,step:0.5}),
  recipe('milk','纯牛奶','drink','盒（250 ml）',[['milk_whole',250]],['选择正规包装纯牛奶，冷藏要求以包装为准。'],{...anytime,min:1,max:2,step:1}),
  recipe('skim','脱脂牛奶','drink','盒（250 ml）',[['milk_skim',250]],['按实际包装营养标签和容量估算。'],{...anytime,min:1,max:2,step:1}),
  recipe('soy','无糖豆浆','drink','杯（300 ml）',[['soy_milk',300]],['选择已煮熟的无糖豆浆，外购时确认是否加糖。'],{...anytime,min:1,max:2,step:1}),
  recipe('yogurt','原味无糖酸奶','drink','杯（200 g）',[['yogurt_plain',200]],['查看配料表和营养标签，按整杯容量估算。'],{...anytime,min:1,max:2,step:1}),
  recipe('apple','苹果','fruit','份（可食部 150 g）',[['apple',150]],['洗净，去核，可分到两餐之间吃。'],{...anytime,max:1}),
  recipe('banana','香蕉','fruit','根（去皮约 100 g）',[['banana',100]],['去皮后食用，大小不同可调整份量。'],{...anytime,max:1}),
  recipe('orange','橙子','fruit','份（去皮约 150 g）',[['orange',150]],['剥皮，按可食部估算。'],{...anytime,max:1}),
  recipe('berry','草莓','fruit','碗（可食部 150 g）',[['strawberry',150]],['流水洗净后去蒂，及时食用。'],{...anytime,max:1}),
  recipe('walnut','原味核桃仁','nuts','小份（15 g）',[['walnut',15]],['选原味核桃仁，重量不含壳。'],{...anytime,max:1,step:1}),
  recipe('peanut','原味花生','nuts','小份（15 g）',[['peanuts',15]],['选择熟制、原味花生，重量不含壳。'],{...anytime,max:1,step:1}),
  recipe('almond','原味杏仁','nuts','小份（15 g）',[['almonds',15]],['按包装标识选可直接食用的原味坚果。'],{...anytime,max:1,step:1}),
  recipe('tofu_dried','原味豆腐干','protein','份（成品 100 g）',[['tofu_dried',100]],['购买即食熟制豆腐干，核对包装配料与钠含量。'],anytime),
  recipe('tuna','水浸金枪鱼','protein','份（沥水后 100 g）',[['tuna_can',100]],['打开水浸罐头，沥去水分后食用，开罐后按包装要求冷藏。'],{...ready,min:1,max:2,step:0.5}),
  recipe('cucumber','拍黄瓜','vegetable','盘（黄瓜 200 g）',[['cucumber',200],['olive_oil',3]],['黄瓜洗净切块，按口味少量调味，参考配方含 3 g 油。'],{...ready,slots:every}),
  recipe('tomato','鲜番茄','vegetable','份（番茄 200 g）',[['tomato',200]],['洗净切块，可搭面包或成品饭。'],{...ready,slots:every}),
  recipe('lettuce','焯生菜','vegetable','盘（生菜 200 g）',[['lettuce',200],['olive_oil',5]],['生菜洗净焯熟，沥水后拌入油和少量调味。'],ready),
  recipe('broccoli','蒜香西兰花','vegetable','盘（西兰花 200 g）',[['broccoli',200],['olive_oil',5]],['西兰花掰小朵洗净，用少量水焖熟，再用油和蒜调味。']),
  recipe('cabbage','清炒白菜','vegetable','盘（白菜 220 g）',[['cabbage',220],['olive_oil',5]],['白菜洗净切段，先炒菜帮，再下叶片炒熟。']),
  recipe('spinach','清炒菠菜','vegetable','盘（菠菜 200 g）',[['spinach',200],['olive_oil',5]],['菠菜洗净焯水，再用少量油翻炒调味。']),
  recipe('veg_pair','胡萝卜炒菜花','vegetable','盘（蔬菜合计 220 g）',[['carrot',70],['cauliflower',150],['olive_oil',5]],['胡萝卜切片、菜花掰小朵，少量水焖熟后翻炒。']),
  recipe('mushroom_veg','香菇炒青椒','vegetable','盘（蔬菜合计 200 g）',[['mushroom',100],['bell_pepper',100],['olive_oil',5]],['香菇洗净切片先炒熟，再加青椒翻炒。']),
  recipe('chicken','香煎鸡腿肉','protein','份（去皮鸡腿生重 140 g）',[['chicken_thigh',140],['olive_oil',5]],['鸡腿肉切厚薄均匀，少量油煎至中心完全熟透。']),
  recipe('chicken_broccoli','西兰花炒鸡丁','protein','份（鸡胸生重 140 g）',[['chicken_breast',140],['broccoli',80],['olive_oil',7]],['鸡胸切丁，西兰花焯熟，鸡肉炒熟后合炒。']),
  recipe('beef_pepper','青椒牛肉','protein','份（牛肉生重 140 g）',[['beef_lean',140],['bell_pepper',80],['olive_oil',7]],['牛肉逆纹切片，炒至完全熟透，再加青椒翻炒。']),
  recipe('pork_mushroom','香菇炒里脊','protein','份（里脊生重 140 g）',[['pork_loin',140],['mushroom',80],['olive_oil',7]],['里脊切片与香菇分批炒熟后合炒，肉片中心需熟透。']),
  recipe('fish','清蒸鲈鱼','protein','份（鱼肉可食部生重 160 g）',[['basa_fish',160],['olive_oil',3]],['鱼肉加姜蒸至中心完全熟透，按口味少量调味。']),
  recipe('salmon','香煎三文鱼','protein','份（鱼肉生重 140 g）',[['salmon',140],['olive_oil',3]],['少量油煎熟，确保鱼肉中心熟透。']),
  recipe('shrimp_tofu','虾仁炖豆腐','protein','碗（虾仁 100 g、豆腐 120 g）',[['shrimp',100],['tofu_firm',120],['olive_oil',5]],['虾仁与豆腐加少量水煮至完全熟透，再调味。']),
  recipe('tomato_egg','番茄炒蛋','protein','份（约 2 个蛋、番茄 150 g）',[['egg',100],['tomato',150],['olive_oil',7]],['先用部分油炒熟鸡蛋盛出，炒软番茄，再合炒。']),
  recipe('tofu_mushroom','香菇烧豆腐','protein','碗（北豆腐 200 g）',[['tofu_firm',200],['mushroom',80],['olive_oil',7]],['豆腐切块，和炒香的香菇加少量水煮熟收汁。']),
  recipe('pork_potato','土豆炖瘦肉','protein','碗（里脊 120 g、土豆 100 g）',[['pork_loin',120],['potato',100],['carrot',50],['olive_oil',7]],['瘦肉切块炒至变色，加土豆、胡萝卜和水炖至肉菜熟透。']),
  recipe('egg_noodle','番茄鸡蛋面','mixed','碗（干面 80 g、约 2 个蛋）',[['noodles_dry',80],['egg',100],['tomato',150],['spinach',100],['olive_oil',7]],['番茄炒软加水，下面条、鸡蛋和菠菜，全部煮熟。'],{min:1,max:1.5}),
  recipe('beef_noodle','青菜牛肉汤面','mixed','碗（干面 80 g、牛肉 120 g）',[['noodles_dry',80],['beef_lean',120],['cabbage',150],['olive_oil',5]],['面条、白菜和牛肉片煮至完全熟透，汤料单独少量添加。'],{min:1,max:1.5}),
  recipe('tofu_noodle','菌菇豆腐面','mixed','碗（干面 80 g、豆腐 180 g）',[['buckwheat_noodle',80],['tofu_firm',180],['mushroom',80],['cabbage',100],['olive_oil',5]],['菌菇与豆腐煮熟，加面和白菜继续煮熟。'],{min:1,max:1.5}),
  recipe('egg_fried_rice','蔬菜鸡蛋炒饭','mixed','盘（熟饭 200 g、约 2 个蛋）',[['rice_cooked',200],['egg',100],['carrot',60],['bell_pepper',60],['olive_oil',8]],['熟饭及时冷藏保存，炒饭时与鸡蛋蔬菜一起彻底热透。'],{min:1,max:1.5}),
  recipe('chicken_sandwich','鸡肉全麦三明治','mixed','份（吐司 60 g、鸡胸 100 g）',[['bread_whole',60],['chicken_breast',100],['lettuce',40],['tomato',60],['olive_oil',4]],['鸡肉煎至熟透，蔬菜洗净，夹入吐司，酱料另放。'],{slots:['breakfast','lunch','dinner'],min:1,max:1.5}),
];
function menu(id:string,name:string,kind:Menu['kind'],dishes:string[],order:string,scenes=mainScenes):Menu {
  return {id,name,kind,dishes,order,scenes};
}
export const MENUS: Menu[] = [
  menu('b_oats','燕麦牛奶早餐','breakfast',['oats','egg','apple'],'可买即食燕麦、纯牛奶、熟鸡蛋和一个苹果。',all),
  menu('b_soy','豆浆馒头早餐','breakfast',['bun','soy','egg','orange'],'豆浆选无糖，馒头与鸡蛋分开拿。',all),
  menu('b_toast','吐司酸奶早餐','breakfast',['bread','yogurt','egg','banana'],'看整份包装容量，酸奶和面包可分开食用。',all),
  menu('b_sweet','红薯牛奶早餐','breakfast',['sweet','milk','egg','apple'],'买原味蒸红薯，搭配纯奶和熟鸡蛋。',all),
  menu('b_corn','玉米豆干早餐','breakfast',['corn','soy','tofu_dried','orange'],'原味熟玉米搭无糖豆浆，豆干选熟制即食款。',all),
  menu('b_soy_oat','豆浆燕麦早餐','breakfast',['soy_oats','banana','peanut'],'已煮熟豆浆泡即食燕麦，花生选原味熟制。',all),
  menu('b_bread_soy','全麦豆浆早餐','breakfast',['bread','soy','tofu_dried','apple'],'面包、豆浆、豆干都按包装核对配料。',all),
  menu('b_congee','小米粥配蒸蛋','breakfast',['congee','egg_cup','bun','cucumber'],'粥之外再安排蛋和少量主食。'),
  menu('b_sandwich','鸡肉三明治早餐','breakfast',['chicken_sandwich','milk','orange'],'鸡肉需熟透，外购三明治酱汁另放。'),
  menu('b_plain','白粥豆干早餐','breakfast',['plain_congee','tofu_dried','sweet','egg'],'粥搭配蛋和豆干，留意咸菜及卤制品用量。',all),
  menu('m_chicken','鸡腿饭配时蔬','main',['rice','chicken','broccoli'],'选非油炸鸡腿，搭一份蔬菜，饭菜分装。'),
  menu('m_beef','青椒牛肉家常饭','main',['rice','beef_pepper','cabbage'],'牛肉和青椒选能看清原料的，米饭单装。'),
  menu('m_pork','香菇里脊家常饭','main',['rice','pork_mushroom','spinach'],'炒菜备注少油，浓汁单放，再配绿叶菜。'),
  menu('m_fish','清蒸鱼配米饭','main',['rice','fish','veg_pair'],'选清蒸鱼，询问可食鱼肉份量，避开裹粉油炸。'),
  menu('m_tomato','番茄炒蛋豆干饭','main',['rice','tomato_egg','tofu_dried','cucumber'],'番茄蛋配一小份豆干，炒菜少油。'),
  menu('m_shrimp','虾仁豆腐家常饭','main',['rice','shrimp_tofu','cabbage'],'虾仁豆腐与米饭分开装，再选一份蔬菜。'),
  menu('m_tofu','香菇豆腐双拼饭','main',['rice','tofu_mushroom','egg','broccoli'],'豆腐配一颗蛋，另搭蔬菜。'),
  menu('m_salmon','煎鱼配红薯','main',['sweet','salmon','spinach'],'煎鱼少油，红薯可换熟米饭。'),
  menu('m_potato','土豆炖肉家常饭','main',['rice','pork_potato','mushroom_veg'],'炖菜已有土豆，米饭按饥饱与计划份量调整。'),
  menu('m_noodle_egg','番茄鸡蛋面配豆干','main',['egg_noodle','tofu_dried','cucumber'],'面条煮熟，另加蛋或豆干，不靠喝汤补足一餐。'),
  menu('m_noodle_beef','青菜牛肉面','main',['beef_noodle','egg','cucumber'],'选清汤面，加牛肉和蔬菜，汤底按口味少喝。'),
  menu('m_noodle_tofu','菌菇豆腐面','main',['tofu_noodle','egg','tomato'],'菌菇豆腐面配熟蛋，调味汁单放。'),
  menu('m_fried','家常炒饭配牛奶','main',['egg_fried_rice','milk','lettuce'],'炒饭少油，另配蔬菜，奶可放两餐之间。'),
  menu('m_chicken_bowl','鸡丁配馒头','main',['bun','chicken_broccoli','veg_pair'],'馒头也可作正餐主食，搭配肉和蔬菜。'),
  menu('q_tuna','金枪鱼米饭便当','main',['rice','tuna','tomato'],'即食米饭按包装充分加热，搭水浸鱼罐头与洗净番茄。',['quick']),
  menu('q_tofu','豆干鸡蛋便当','main',['rice','tofu_dried','egg','cucumber'],'熟制即食豆干配熟鸡蛋，米饭按包装加热。',['quick']),
  menu('q_bread','金枪鱼全麦餐','main',['bread','tuna','cucumber','yogurt'],'吐司夹沥水金枪鱼，另搭黄瓜与无糖酸奶。',['quick']),
  menu('q_sweet','红薯鸡蛋豆浆餐','main',['sweet','egg','soy','tomato'],'原味熟红薯配熟蛋、已煮熟无糖豆浆与番茄。',['quick']),
  menu('q_corn','玉米豆干组合餐','main',['corn','tofu_dried','milk','cucumber'],'买熟玉米、即食豆干、纯奶和可生食蔬菜。',['quick']),
  menu('q_bun','馒头金枪鱼餐','main',['bun','tuna','tomato','soy'],'馒头蒸热，鱼罐头沥水，搭无糖熟豆浆。',['quick']),
  menu('q_yogurt','全麦豆干酸奶餐','main',['bread','tofu_dried','yogurt','tomato'],'全麦面包与原味豆干，搭冷藏无糖酸奶。',['quick']),
  menu('q_rice_egg','鸡蛋豆干米饭餐','main',['rice','egg','tofu_dried','tomato'],'选择熟蛋和即食豆干，米饭按说明充分加热。',['quick']),
  menu('s_milk','牛奶与水果','snack',['milk','banana'],'训练前后或两餐之间按饥饱安排。',all),
  menu('s_yogurt','酸奶与核桃','snack',['yogurt','walnut','apple'],'坚果分装成小份，酸奶按包装冷藏。',all),
  menu('s_soy','豆浆与水果','snack',['soy','orange','peanut'],'无糖熟豆浆配水果，花生选原味熟制。',all),
  menu('s_egg','鸡蛋与水果','snack',['egg','apple','almond'],'熟鸡蛋与整果，坚果按小份安排。',all),
  menu('s_tofu','豆干与水果','snack',['tofu_dried','banana'],'即食豆干配整果，留意包装盐含量。',all),
  menu('s_oat','一碗豆浆燕麦','snack',['soy_oats'],'需要更方便时，用熟豆浆泡即食燕麦。',all),
];
