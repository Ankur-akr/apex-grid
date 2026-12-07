// Saved model outputs from user-supplied prediction spreadsheets, joined to predict-race.csv.
// Scores retain the supplied numerical values; points use modern Grand Prix scoring.
const drivers = [
["leclerc","Charles Leclerc","ferrari",1],["perez","Sergio Pérez","red_bull",2],["hamilton","Lewis Hamilton","mercedes",3],["norris","Lando Norris","mclaren",4],["piastri","Oscar Piastri","mclaren",5],["russell","George Russell","mercedes",6],["sainz","Carlos Sainz","ferrari",7],["alonso","Fernando Alonso","aston_martin",8],["ocon","Esteban Ocon","alpine",9],["albon","Alexander Albon","williams",10],["verstappen","Max Verstappen","red_bull",11],["gasly","Pierre Gasly","alpine",12],["ricciardo","Daniel Ricciardo","alphatauri",13],["bottas","Valtteri Bottas","alfa",14],["stroll","Lance Stroll","aston_martin",15],["hulkenberg","Nico Hülkenberg","haas",16],["magnussen","Kevin Magnussen","haas",17],["sargeant","Logan Sargeant","williams",18],["zhou","Zhou Guanyu","alfa",19],["tsunoda","Yuki Tsunoda","alphatauri",20]
];
const scores = {
linear:[["verstappen",5.191085815429688],["perez",5.21441650390625],["leclerc",5.576171875],["norris",6.155960083007812],["hamilton",6.586959838867188],["piastri",7.0006103515625],["sainz",7.164138793945312],["russell",7.724777221679688],["alonso",9.3848876953125],["stroll",11.5223388671875],["ocon",11.56362915039062],["gasly",11.91618347167969],["albon",11.93406677246094],["ricciardo",12.07736206054688],["hulkenberg",12.76310729980469],["tsunoda",13.55809020996094],["bottas",13.626220703125],["magnussen",13.63897705078125],["sargeant",14.35447692871094],["zhou",14.64248657226562]],
mlp:[["perez",7.509752371732186],["leclerc",7.936472867243526],["verstappen",8.007820762266935],["norris",8.608353043137466],["hamilton",8.831650902602401],["piastri",9.488155406817222],["sainz",9.797917282891369],["russell",10.19951345870271],["alonso",11.5983047496941],["stroll",13.92440720253203],["ocon",14.08029207515374],["gasly",14.37700829253203],["albon",14.43949525465971],["ricciardo",14.57185812621894],["hulkenberg",15.09236277723505],["tsunoda",15.47533878599723],["bottas",15.75591743951863],["magnussen",15.7665776559986],["sargeant",16.31221209554672],["zhou",16.51019383608767]]
};
const names={linear:"Linear Regression",mlp:"MLP Regressor"};
const points=[25,18,15,12,10,8,6,4,2,1];
export const historicalSummary={rows:10779,columns:78,seasons:Array.from({length:40},(_,i)=>1983+i),drivers:160,constructors:53};
export function savedRace(model="linear"){
 if(!scores[model])return null;
 return {sample:true,saved:true,model:names[model],modelId:model,raceName:"Spa-Francorchamps / Belgian GP dataset",race_predictions:scores[model].map(([id,score],i)=>{const [,driver,constructor,grid]=drivers.find(d=>d[0]===id);return {season:2024,round:14,driver,driver_id:id,constructor,grid,"Predicted":score,"Predicted Position":i+1,"Predicted Points":points[i]??0}})};
}
