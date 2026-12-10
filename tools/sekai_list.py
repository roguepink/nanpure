#!/usr/bin/env python3
"""世界遺産めぐり(日本一周のあと 48面〜300面)の 一覧。旅の順番どおり。
  python3 tools/sekai_list.py        → 数をかぞえて、rewards-sekai.js を作る
  python3 tools/sekai_list.py --prompts → Flow に頼む 英語の説明を 4つずつ 出す
名前・国・ひとこと・絵文字・(Flow 用の英語)。絵は img/sekai/001.jpg〜。"""
import json, sys
from pathlib import Path

W = [
# ── 12-10 組みかえ済み(tools/sekai_shuffle.py)。行の順 = 絵の番号。同じ国・似た絵が 続かない 並び ──
('ペトラ', 'ヨルダン', '岩を ほった 神殿', '🐪', 'Petra Treasury carved in pink rock with a camel in front'),  # 中央アジア・中東
('ヴァトナヨークトル', 'アイスランド', '青い 氷の洞くつ', '🧊', 'Vatnajokull blue ice cave'),  # ヨーロッパ(中・東・北)
('トンガリロ', 'ニュージーランド', '色の ついた 火口湖', '🌋', 'Tongariro emerald crater lakes'),  # オセアニア
('ハンピ', 'インド', '大きな岩の丘と 石の寺', '🪨', 'Hampi, giant boulders and an ancient stone temple at sunset'),  # 南アジア
('バガン', 'ミャンマー', 'たくさんの塔と 気球', '🎈', 'Bagan plain with thousands of pagodas and hot-air balloons at dawn'),  # 東南アジア
('昌徳宮', '韓国', '王さまの 宮殿と 池の庭', '🏯', 'Changdeokgung palace garden, a pavilion with colorful painted eaves beside a square lotus pond'),  # 東アジア
('ブルージュ', 'ベルギー', '運河と 古い町', '🦢', 'Bruges canal with swans and medieval houses'),  # ヨーロッパ(西)
('アクロポリス', 'ギリシャ', '丘の上の 神殿', '🏛️', 'the Parthenon on the Acropolis hill at golden hour'),  # ヨーロッパ(南)
('ガヴァルニー', 'フランス', '大きな 岩の谷と 滝', '⛰️', 'Cirque de Gavarnie in the Pyrenees with a tall waterfall'),  # ヨーロッパ(西)
('オールド・ハバナ', 'キューバ', 'カラフルな車と 町', '🚗', 'Old Havana colorful street with classic cars'),  # 中南米
('ストーンヘンジ', 'イギリス', '草原の 大きな石の輪', '🪨', 'Stonehenge stone circle on green plain'),  # ヨーロッパ(西)
('コルドバ', 'スペイン', 'しま模様の アーチ', '🕌', 'Mezquita of Cordoba red-and-white striped arches'),  # ヨーロッパ(南)
('バンベルク', 'ドイツ', '川の上の 古い市役所', '🏠', 'Bamberg old town hall on a bridge over the river'),  # ヨーロッパ(西)
('桂林', '中国', 'とがった山と 川の いかだ', '🛶', 'Li river near Guilin, karst mountains and a bamboo raft on calm water at dawn'),  # 東アジア
('ドロミーティ', 'イタリア', 'ぎざぎざの 岩山', '⛰️', 'Dolomites jagged peaks with green meadows and a chapel'),  # ヨーロッパ(南)
('マラケシュ', 'モロッコ', '夕方の広場と 塔', '🌙', 'Marrakech Koutoubia minaret at dusk with palm trees'),  # アフリカ
('キャンディ', 'スリランカ', '湖の そばの お寺', '🛕', 'Temple of the Tooth beside Kandy lake with hills'),  # 南アジア
('ビャウォヴィエジャの森', 'ポーランド', 'バイソンの 森', '🦬', 'European bison in an ancient forest'),  # ヨーロッパ(中・東・北)
('ブハラ', 'ウズベキスタン', '古い塔と 町', '🕌', 'Kalyan minaret and mosque in Bukhara at golden hour'),  # 中央アジア・中東
('ブリッゲン', 'ノルウェー', 'カラフルな 木の倉庫', '🏠', 'Bryggen colorful wooden houses on the harbor in Bergen'),  # ヨーロッパ(中・東・北)
('自由の女神', 'アメリカ', '港の 大きな像', '🗽', 'Statue of Liberty in the harbor'),  # 北アメリカ
('フォンニャ洞窟', 'ベトナム', '光が さしこむ 大きな洞くつ', '🕳️', 'Phong Nha cave, a huge cavern with sunbeams and green jungle inside'),  # 東南アジア
('プラハ', 'チェコ', '橋と 塔の町', '🌉', 'Prague Charles bridge and castle'),  # ヨーロッパ(中・東・北)
('スプリト', 'クロアチア', '海辺の 古い宮殿', '🏛️', 'Split Diocletian palace and waterfront with palm trees'),  # ヨーロッパ(南)
('タッシリ・ナジェール', 'アルジェリア', '岩のアーチと 砂漠', '🐄', 'Tassili n Ajjer rock arches in the Sahara desert'),  # アフリカ
('ザルツブルク', 'オーストリア', '丘の上の 城と町', '🎻', 'Salzburg old town with fortress on the hill'),  # ヨーロッパ(西)
('マカオ歴史地区', '中国', '正面だけ のこった 教会', '⛪', 'Ruins of Saint Paul facade in Macau at the top of wide stone stairs'),  # 東アジア
('モスタル', 'ボスニア・ヘルツェゴビナ', 'アーチの 古い橋', '🌉', 'Mostar Old Bridge stone arch over a green river'),  # ヨーロッパ(南)
('リオデジャネイロ', 'ブラジル', '山と 海の町', '🏖️', 'Rio de Janeiro Sugarloaf Mountain and beach'),  # 中南米
('アムステルダムの運河', 'オランダ', '運河と 細い家', '🚲', 'Amsterdam canal with narrow houses and bicycles'),  # ヨーロッパ(西)
('パムッカレ', 'トルコ', '白い石の だんだんと 温泉', '🤍', 'Pamukkale white travertine terraces with blue pools'),  # 中央アジア・中東
('カジランガ', 'インド', 'サイの いる 草原', '🦏', 'one-horned rhinos in tall green grassland with misty hills'),  # 南アジア
('スケリッグ・マイケル', 'アイルランド', '海の岩の島と パフィン', '🐦', 'Skellig Michael rocky island with puffins'),  # ヨーロッパ(西)
('モルドヴァの修道院', 'ルーマニア', '外かべに 絵のある 教会', '🎨', 'painted monastery of Voronet with colorful walls'),  # ヨーロッパ(中・東・北)
('パリのセーヌ河岸', 'フランス', '川と 鉄の塔', '🗼', 'Paris Seine river with the Eiffel tower and bridges'),  # ヨーロッパ(西)
('ブルー・マウンテンズ', 'オーストラリア', '青い山と 三つの岩', '🐨', 'Blue Mountains with Three Sisters and a koala'),  # オセアニア
('トゥバタハ岩礁', 'フィリピン', 'サンゴと 魚の海', '🐠', 'Tubbataha reef, colorful coral and tropical fish underwater, sunbeams'),  # 東南アジア
('リドー運河', 'カナダ', '運河と 赤い葉', '🍁', 'Rideau canal with red maple leaves'),  # 北アメリカ
('ライン渓谷', 'ドイツ', '川ぞいの お城と ぶどう畑', '🍇', 'Rhine valley castle above vineyards and river'),  # ヨーロッパ(西)
('マラッカ', 'マレーシア', '赤い建物と 川の町', '🚤', 'Malacca red colonial buildings, clock tower and a riverside with flowers'),  # 東南アジア
('楽山大仏', '中国', 'がけを ほった 大きな仏さま', '🙏', 'Leshan Giant Buddha carved into a red cliff beside a river, green trees around'),  # 東アジア
('アルベロベッロ', 'イタリア', 'とんがり屋根の 家', '🏠', 'Alberobello trulli houses with cone-shaped stone roofs'),  # ヨーロッパ(南)
('キュー王立植物園', 'イギリス', 'ガラスの 温室', '🌿', 'Kew Gardens Palm House glasshouse with flower beds'),  # ヨーロッパ(西)
('アルハンブラ宮殿', 'スペイン', '夕日の 宮殿と 雪山', '🏰', 'Alhambra palace at sunset with snowy Sierra Nevada'),  # ヨーロッパ(南)
('サガルマータ', 'ネパール', 'エベレストの 山', '🏔️', 'Mount Everest snowy peaks with prayer flags in the foreground'),  # 南アジア
('レーティッシュ鉄道', 'スイス', '石の橋を 走る 赤い列車', '🚂', 'red train crossing the Landwasser stone viaduct in the Alps'),  # ヨーロッパ(西)
('リガ', 'ラトビア', 'かざりの 多い建物', '🏛️', 'Riga ornate art nouveau buildings'),  # ヨーロッパ(中・東・北)
('バイヨン', 'カンボジア', 'ほほえむ 石の顔', '😊', 'Bayon temple, towers carved with large calm smiling stone faces, jungle light'),  # 東南アジア
('済州島', '韓国', '海から そびえる 日の出の山', '🌋', 'Seongsan Ilchulbong crater rising from the sea at sunrise on Jeju island, yellow canola flowers in front'),  # 東アジア
('タリン旧市街', 'エストニア', 'とんがり屋根の町', '🏰', 'Tallinn old town red roofs and towers'),  # ヨーロッパ(中・東・北)
('蘇州の庭園', '中国', 'まるい門と 池の庭', '🪷', 'Suzhou classical garden, round moon gate, koi pond, rocks and a small pavilion'),  # 東アジア
('ナスカの地上絵', 'ペルー', '砂漠に えがかれた ハチドリ', '🐦', 'Nazca lines hummingbird in the desert from above'),  # 中南米
('アブ・シンベル', 'エジプト', '岩の 大きな像', '🗿', 'Abu Simbel temple with four giant seated stone statues'),  # アフリカ
('バイカル湖', 'ロシア', '冬の 青い氷の湖', '🧊', 'Lake Baikal in winter, clear blue ice cracks on the frozen lake, low sun'),  # 東アジア
('リラ修道院', 'ブルガリア', 'しま模様の 修道院', '⛪', 'Rila monastery striped arches in the mountains'),  # ヨーロッパ(南)
('グレート・スモーキー山脈', 'アメリカ', 'けむる 山なみ', '🍂', 'Great Smoky Mountains misty ridges in autumn'),  # 北アメリカ
('ンゴロンゴロ', 'タンザニア', '火口の中の ライオン', '🦁', 'Ngorongoro crater with lions resting in the grass'),  # アフリカ
('ドウロのぶどう畑', 'ポルトガル', 'だんだんの ぶどう畑', '🍇', 'Douro valley terraced vineyards along a winding river'),  # ヨーロッパ(南)
('コモド国立公園', 'インドネシア', '大トカゲと ピンクの浜', '🦎', 'a Komodo dragon on a pink sand beach with green hills and turquoise sea'),  # 東南アジア
('シミエン国立公園', 'エチオピア', 'けわしい山と サル', '🐒', 'Simien mountains cliffs with gelada monkeys on the grass'),  # アフリカ
('マハーバリプラム', 'インド', '海辺の 石の寺', '🌊', 'Shore Temple at Mahabalipuram, granite temple by the sea with waves'),  # 南アジア
('チンクエ・テッレ', 'イタリア', '海辺の 五つの村', '🏘️', 'Cinque Terre colorful houses above the sea'),  # ヨーロッパ(南)
('ポン・デュ・ガール', 'フランス', '三段の 石の橋', '🌉', 'Pont du Gard three-tier Roman aqueduct over a river'),  # ヨーロッパ(西)
('ロス・グラシアレス', 'アルゼンチン', '大きな 氷河', '🧊', 'Perito Moreno glacier'),  # 中南米
('アルダブラ環礁', 'セーシェル', '大きな リクガメ', '🐢', 'Aldabra giant tortoises on a white beach with turquoise lagoon'),  # アフリカ
('テオティワカン', 'メキシコ', '太陽の ピラミッド', '☀️', 'Teotihuacan Pyramid of the Sun'),  # 中南米
('セビリア', 'スペイン', '大聖堂と 高い塔', '⛪', 'Seville cathedral and Giralda tower with orange trees'),  # ヨーロッパ(南)
('クヴェードリンブルク', 'ドイツ', '木組みの家の 町', '🏡', 'Quedlinburg half-timbered houses'),  # ヨーロッパ(西)
('ツィンギ', 'マダガスカル', 'とがった 岩の森', '🪨', 'Tsingy de Bemaraha sharp limestone needles with a lemur'),  # アフリカ
('イグアスの滝', 'アルゼンチン・ブラジル', 'たくさんの滝と にじ', '🌈', 'Iguazu Falls with a rainbow'),  # 中南米
('ドロットニングホルム', 'スウェーデン', '湖畔の 宮殿', '👑', 'Drottningholm palace by the lake'),  # ヨーロッパ(中・東・北)
('頤和園', '中国', '湖と 塔のある 庭', '🌸', 'Summer Palace in Beijing, lake with a hilltop pagoda tower, long bridge, willow trees'),  # 東アジア
('ロードス島', 'ギリシャ', '中世の 騎士の町', '🏰', 'Rhodes medieval old town walls and harbor'),  # ヨーロッパ(南)
('ホイアン', 'ベトナム', 'ちょうちんの 町', '🏮', 'Hoi An ancient town at night, colorful silk lanterns over yellow houses by the river'),  # 東南アジア
('ケープ植物区', '南アフリカ', '平らな山と 花', '🌸', 'Table Mountain with protea flowers in the foreground'),  # アフリカ
('ジャイプール', 'インド', 'ピンクの町の 窓の宮殿', '🩷', 'Hawa Mahal palace facade in Jaipur, pink sandstone with many small windows'),  # 南アジア
('ウェストミンスター', 'イギリス', '時計塔と 川', '🕰️', 'Westminster palace and clock tower by the Thames'),  # ヨーロッパ(西)
('クラクフ', 'ポーランド', '大きな 広場', '🐴', 'Krakow main square with horse carriage'),  # ヨーロッパ(中・東・北)
('シェーンブルン宮殿', 'オーストリア', '黄色い 宮殿と 庭', '👑', 'Schonbrunn palace yellow facade and gardens'),  # ヨーロッパ(西)
('ハワイ火山', 'アメリカ', '赤い ようがんと 海', '🌋', 'Hawaii volcano lava flowing into the sea'),  # 北アメリカ
('ヴィクトリアの滝', 'ザンビア・ジンバブエ', '大きな滝と にじ', '🌈', 'Victoria Falls with a rainbow in the mist'),  # アフリカ
('アヴィニョン', 'フランス', 'とちゅうで 終わる橋', '🌉', 'Avignon bridge and papal palace'),  # ヨーロッパ(西)
('ハニ棚田', '中国', '空を うつす 山の棚田', '🌾', 'Honghe Hani rice terraces filled with water reflecting a pink sunrise sky'),  # 東アジア
('イスタンブール', 'トルコ', '大きなドームと 塔の町', '🕌', 'Istanbul skyline with big domes and slender minarets across the water at sunset'),  # 中央アジア・中東
('フィレンツェ', 'イタリア', '赤い ドームの 町', '🧱', 'Florence cathedral red dome over the city with hills'),  # ヨーロッパ(南)
('シュコツィアン洞窟', 'スロベニア', '地下の 大きな谷', '🕳️', 'Skocjan caves underground canyon with a bridge'),  # ヨーロッパ(中・東・北)
('恐竜州立公園', 'カナダ', '恐竜の化石の 荒れ地', '🦕', 'Dinosaur Provincial Park badlands with a fossil'),  # 北アメリカ
('ゴール', 'スリランカ', '海辺の 城壁と 灯台', '🗼', 'Galle fort white lighthouse on the sea wall with palm trees'),  # 南アジア
('オフリド湖', '北マケドニア', '湖を 見おろす 教会', '⛪', 'Church of Saint John at Kaneo on a cliff above Lake Ohrid'),  # ヨーロッパ(南)
('アイト・ベン・ハドゥ', 'モロッコ', '土の 城の村', '🏰', 'Ait Benhaddou mud-brick kasbah village on a hill'),  # アフリカ
('スコータイ', 'タイ', '池の そばの 仏さま', '🙏', 'Sukhothai, a large seated Buddha statue among ruined columns beside a lotus pond'),  # 東南アジア
('ウルル', 'オーストラリア', '赤い 大きな一枚岩', '🪨', 'Uluru red rock at sunset'),  # オセアニア
('パンタナール', 'ブラジル', '湿地の ジャガーと 鳥', '🐆', 'Pantanal wetland with jaguar'),  # 中南米
('シギショアラ', 'ルーマニア', 'カラフルな 時計塔の町', '🕰️', 'Sighisoara clock tower and colorful houses'),  # ヨーロッパ(中・東・北)
('テイデ山', 'スペイン', '島の火山と 星空', '🌌', 'Mount Teide volcano under a starry sky in Tenerife'),  # ヨーロッパ(南)
('ガラパゴス諸島', 'エクアドル', 'ゾウガメと イグアナ', '🐢', 'Galapagos giant tortoise and iguana'),  # 中南米
('九寨溝', '中国', '青い湖と 滝の谷', '💧', 'Jiuzhaigou valley turquoise lakes and terraced waterfalls with autumn trees'),  # 東アジア
('プリトヴィツェ湖群', 'クロアチア', 'だんだんの 滝と湖', '💦', 'Plitvice lakes waterfalls and wooden boardwalk'),  # ヨーロッパ(南)
('ティカル', 'グアテマラ', 'ジャングルから つき出た ピラミッド', '🦜', 'Tikal pyramids above the jungle canopy'),  # 中南米
('サマルカンド', 'ウズベキスタン', '青いタイルの 広場', '🔵', 'Registan square in Samarkand, three madrasas with blue tiled domes'),  # 中央アジア・中東
('ロンドン塔', 'イギリス', '古い お城', '🏰', 'Tower of London castle'),  # ヨーロッパ(西)
('ヴァレッタ', 'マルタ', '海に かこまれた 城の町', '⛵', 'Valletta fortified city and harbor with boats'),  # ヨーロッパ(南)
('ガイランゲルフィヨルド', 'ノルウェー', '深い 入り江と 滝', '⛴️', 'Geirangerfjord with waterfalls and a small ship'),  # ヨーロッパ(中・東・北)
('オルホン渓谷', 'モンゴル', '草原と 白いゲル', '🐎', 'Orkhon valley grassland with white yurts and horses under a wide blue sky'),  # 東アジア
('ペルセポリス', 'イラン', '古い王の都の 柱', '🏛️', 'Persepolis ancient stone columns and carved stairways'),  # 中央アジア・中東
('カルカソンヌ', 'フランス', '城壁に かこまれた町', '🏰', 'Carcassonne medieval walled city with towers'),  # ヨーロッパ(西)
('マテーラ', 'イタリア', '岩の 洞くつの町', '🪨', 'Matera Sassi cave dwellings on a ravine at dusk'),  # ヨーロッパ(南)
('ヴュルツブルク', 'ドイツ', '大きな 宮殿と 庭', '⛲', 'Wurzburg Residence palace with gardens'),  # ヨーロッパ(西)
('シンクヴェトリル', 'アイスランド', '大地の さけめ', '🌋', 'Thingvellir rift valley with a waterfall'),  # ヨーロッパ(中・東・北)
('イエローストーン', 'アメリカ', 'にじ色の温泉と バイソン', '🦬', 'Yellowstone Grand Prismatic spring with bison'),  # 北アメリカ
('河回村', '韓国', '川が まがる わらぶき屋根の村', '🏡', 'Hahoe folk village, thatched-roof houses inside a river bend, cliffs and pine trees'),  # 東アジア
('シュンドルボン', 'バングラデシュ', 'トラの すむ マングローブの森', '🐅', 'Sundarbans mangrove forest with a Bengal tiger at the water edge'),  # 南アジア
('ザンジバル', 'タンザニア', '白い帆の舟と 町', '⛵', 'Stone Town Zanzibar seafront with dhow sailing boats'),  # アフリカ
('アレッチ氷河', 'スイス', '大きな 氷河', '🏔️', 'Aletsch glacier flowing between snowy Alps'),  # ヨーロッパ(西)
('ダージリン鉄道', 'インド', '茶畑を 走る 小さな汽車', '🚂', 'Darjeeling toy train steam locomotive among green tea gardens and mountains'),  # 南アジア
('ボロブドゥール', 'インドネシア', '朝もやの 大きな石の寺', '🛕', 'Borobudur stone stupas at misty sunrise with volcanoes in the distance'),  # 東南アジア
('故宮', '中国', '赤い壁と 金の屋根の宮殿', '🏯', 'the Forbidden City in Beijing, golden-tiled roofs and red walls under blue sky'),  # 東アジア
('ジョージタウン', 'マレーシア', 'カラフルな 古い町並み', '🏠', 'George Town Penang, colorful old shophouses with shutters and a trishaw'),  # 東南アジア
('エル・ジェム', 'チュニジア', '大きな 円形闘技場', '🏟️', 'El Jem Roman amphitheatre under blue sky'),  # アフリカ
('チチェン・イッツァ', 'メキシコ', 'だんだんの ピラミッド', '🔺', 'Chichen Itza step pyramid'),  # 中南米
('カルナック神殿', 'エジプト', '太い柱の 神殿', '🏛️', 'Karnak temple, huge carved columns with sunlight'),  # アフリカ
('ヴァッデン海', 'ドイツ・オランダ', '干潟と アザラシ', '🦭', 'Wadden Sea mudflats with seals at low tide'),  # ヨーロッパ(西)
('シントラ', 'ポルトガル', '山の上の カラフルな宮殿', '🏰', 'Pena Palace colorful palace on a forested hill in Sintra'),  # ヨーロッパ(南)
('ハロン湾', 'ベトナム', '海に うかぶ 岩の島々', '⛵', 'Ha Long Bay, limestone islands in emerald water with traditional sailing boats'),  # 東南アジア
('ラム旧市街', 'ケニア', 'ロバと 白い町', '🫏', 'Lamu old town with a donkey in a narrow white street'),  # アフリカ
('セゴビア', 'スペイン', '石のアーチの 水道橋', '🌉', 'Segovia Roman aqueduct stone arches'),  # ヨーロッパ(南)
('スオメンリンナ', 'フィンランド', '海の とりでの島', '⚓', 'Suomenlinna sea fortress islands'),  # ヨーロッパ(中・東・北)
('デルフィ', 'ギリシャ', '山の中の まるい神殿', '🏛️', 'Delphi round tholos temple ruins with mountains'),  # ヨーロッパ(南)
('タオス・プエブロ', 'アメリカ', '土の家の 村', '🏘️', 'Taos Pueblo adobe houses with mountains'),  # 北アメリカ
('マチュ・ピチュ', 'ペルー', '山の上の 空中都市', '🦙', 'Machu Picchu with a llama'),  # 中南米
('クロンボー城', 'デンマーク', '海辺の お城', '🏰', 'Kronborg castle on the coast'),  # ヨーロッパ(中・東・北)
('万里の長城', '中国', '山を こえて つづく 城壁', '🧱', 'the Great Wall of China winding over green mountain ridges in autumn'),  # 東アジア
('サンスーシ宮殿', 'ドイツ', 'だんだんの 庭の宮殿', '🌻', 'Sanssouci palace with terraced vineyard gardens'),  # ヨーロッパ(西)
('ケベック旧市街', 'カナダ', 'お城のような 建物の町', '🏰', 'Old Quebec castle-like hotel above the river'),  # 北アメリカ
('ブッダガヤ', 'インド', '菩提樹と 大きな塔', '🌳', 'Mahabodhi temple tower in Bodh Gaya with a big bodhi tree'),  # 南アジア
('グラン・プラス', 'ベルギー', '金色の 広場', '✨', 'Grand Place in Brussels golden facades'),  # ヨーロッパ(西)
('アマルフィ海岸', 'イタリア', 'がけの上の カラフルな町', '🍋', 'Amalfi coast colorful village on cliffs with lemon trees'),  # ヨーロッパ(南)
('湖水地方', 'イギリス', '湖と 羊の丘', '🐑', 'Lake District lake, green hills and sheep'),  # ヨーロッパ(西)
('チェスキー・クルムロフ', 'チェコ', '川が まがる 赤い屋根の町', '🏰', 'Cesky Krumlov red roofs in a river bend with castle tower'),  # ヨーロッパ(中・東・北)
('ストラスブール', 'フランス', '川ぞいの 木組みの家', '🏡', 'Strasbourg Petite France half-timbered houses by the canal with flowers'),  # ヨーロッパ(西)
('ヴィエリチカ岩塩坑', 'ポーランド', '塩で できた 地下の礼拝堂', '🧂', 'Wieliczka salt mine underground chapel with chandeliers'),  # ヨーロッパ(中・東・北)
('サグラダ・ファミリア', 'スペイン', 'とがった塔の 教会', '⛪', 'Sagrada Familia basilica towers in Barcelona'),  # ヨーロッパ(南)
('グレート・ジンバブエ', 'ジンバブエ', '石を つんだ 古い遺跡', '🧱', 'Great Zimbabwe ancient stone walls and tower'),  # アフリカ
('エフェソス', 'トルコ', '古い 図書館の柱', '🏛️', 'Library of Celsus ruins in Ephesus, marble columns'),  # 中央アジア・中東
('ムザブの谷', 'アルジェリア', '砂色の 家の町', '🏘️', 'M Zab valley town of Ghardaia, pastel cube houses on a hill'),  # アフリカ
('ポタラ宮', '中国', '山の上の 白と赤の宮殿', '🏔️', 'Potala Palace in Lhasa on a hill, white and red walls, snowy mountains behind, blue sky'),  # 東アジア
('ヴァッハウ渓谷', 'オーストリア', '川と ぶどう畑と 修道院', '🍇', 'Wachau valley Danube river with vineyards and an abbey'),  # ヨーロッパ(西)
('バルパライソ', 'チリ', '坂の上の カラフルな家', '🏠', 'Valparaiso colorful hillside houses and funicular'),  # 中南米
('ルンビニ', 'ネパール', 'おしゃかさまの 生まれた庭', '🙏', 'Lumbini sacred garden, a pond, a bodhi tree and a white temple'),  # 南アジア
('コルディレラの棚田', 'フィリピン', '山いっぱいの 棚田', '🌾', 'Ifugao rice terraces carved into steep green mountains'),  # 東南アジア
('ピサ', 'イタリア', 'かたむいた 塔', '🗼', 'Leaning Tower of Pisa and cathedral on green lawn'),  # ヨーロッパ(南)
('仏国寺', '韓国', '石の階段と 古いお寺', '🛕', 'Bulguksa temple in Gyeongju, stone stairways and wooden halls with autumn maple trees'),  # 東アジア
('サルバドール', 'ブラジル', 'カラフルな 坂の広場', '🎨', 'Salvador Pelourinho colorful square'),  # 中南米
('サンマリノ', 'サンマリノ', '山の上の 三つの塔', '🏰', 'San Marino towers on Mount Titano'),  # ヨーロッパ(南)
('シンガポール植物園', 'シンガポール', '南国の花の 庭', '🌺', 'Singapore Botanic Gardens, orchids, a white bandstand and a lake'),  # 東南アジア
('コトル', 'モンテネグロ', '入り江の 古い町', '⛵', 'Kotor old town in a fjord-like bay surrounded by mountains'),  # ヨーロッパ(南)
('エローラ石窟', 'インド', '岩を ほって作った 寺', '🪨', 'Ellora Kailasa temple carved out of a single rock cliff'),  # 南アジア
('ワディ・ラム', 'ヨルダン', '赤い 砂漠', '🏜️', 'Wadi Rum red desert with rock cliffs and a small camp'),  # 中央アジア・中東
('黄山', '中国', '雲の上の 松と 岩山', '⛰️', 'Huangshan granite peaks with crooked pine trees above a sea of clouds'),  # 東アジア
('カルタヘナ', 'コロンビア', '花の バルコニーの町', '🌺', 'Cartagena colorful balconies with flowers'),  # 中南米
('ロックアイランド', 'パラオ', '緑の島と 青い海', '🏝️', 'Rock Islands of Palau'),  # オセアニア
('エバーグレーズ', 'アメリカ', '湿地と ワニ', '🐊', 'Everglades wetland with an alligator and birds'),  # 北アメリカ
('バース', 'イギリス', '古代ローマの お風呂', '♨️', 'Roman Baths in Bath with green water and columns'),  # ヨーロッパ(西)
('カナイマ', 'ベネズエラ', '台地から 落ちる 長い滝', '💧', 'Angel Falls from a tabletop mountain'),  # 中南米
('ヴィース教会', 'ドイツ', '牧場の中の 教会', '⛪', 'Wieskirche church in a green meadow with Alps'),  # ヨーロッパ(西)
('オカバンゴ', 'ボツワナ', '水辺の ゾウ', '🐘', 'Okavango delta elephants walking through water with reeds'),  # アフリカ
('シドニー・オペラハウス', 'オーストラリア', '貝がらのような 屋根', '🐚', 'Sydney Opera House by the harbor'),  # オセアニア
('ボルドー', 'フランス', '水かがみの 広場', '💧', 'Bordeaux Place de la Bourse reflected in the water mirror'),  # ヨーロッパ(西)
('チャンアン', 'ベトナム', '岩山の あいだを ゆく小舟', '🚣', 'Trang An, small rowing boats on a river through limestone karst mountains and rice fields'),  # 東南アジア
('クエンカ', 'スペイン', 'がけに うかぶ家', '🏠', 'Cuenca hanging houses on a cliff edge'),  # ヨーロッパ(南)
('ミルフォード・サウンド', 'ニュージーランド', 'フィヨルドと 滝', '⛰️', 'Milford Sound with waterfall'),  # オセアニア
('ローマ', 'イタリア', 'まるい 闘技場', '🏟️', 'the Colosseum in Rome at sunset'),  # ヨーロッパ(南)
('四川のパンダ', '中国', '竹林の パンダ', '🐼', 'a giant panda eating bamboo in a misty green bamboo forest in the Sichuan mountains'),  # 東アジア
('ヒヴァ', 'ウズベキスタン', '土の城壁の町', '🧱', 'Itchan Kala in Khiva, mud-brick walls and a short turquoise minaret'),  # 中央アジア・中東
('バチカン', 'バチカン', '大きな ドームの 教会', '⛪', 'Saint Peter Basilica dome and square'),  # ヨーロッパ(南)
('パレンケ', 'メキシコ', 'ジャングルの 神殿', '🌿', 'Palenque Maya temple in jungle'),  # 中南米
('セレンゲティ', 'タンザニア', '草原を 走る 動物たち', '🦓', 'Serengeti plains with zebras and wildebeest migration'),  # アフリカ
('カナディアン・ロッキー', 'カナダ', 'エメラルド色の 湖', '🏞️', 'Canadian Rockies emerald lake with peaks'),  # 北アメリカ
('ベレンの塔', 'ポルトガル', '川辺の 白い塔', '🗼', 'Belem tower white stone tower on the river in Lisbon'),  # ヨーロッパ(南)
('ドナウ・デルタ', 'ルーマニア', '水辺の ペリカン', '🐦', 'pelicans in the Danube delta wetlands'),  # ヨーロッパ(中・東・北)
('ドゥブロヴニク', 'クロアチア', 'オレンジ屋根の 海辺の町', '🧡', 'Dubrovnik walled city with orange roofs and blue sea'),  # ヨーロッパ(南)
('ヴェルサイユ宮殿', 'フランス', '金の門と 大きな庭', '⛲', 'Palace of Versailles gardens with fountains'),  # ヨーロッパ(西)
('バリ島の棚田', 'インドネシア', 'ヤシと 緑の棚田', '🌴', 'Bali Jatiluwih green rice terraces with coconut palm trees'),  # 東南アジア
('タージ・マハル', 'インド', '白い 大理石の おはか', '🕌', 'the Taj Mahal white marble at sunrise reflected in the long pool'),  # 南アジア
('メテオラ', 'ギリシャ', '岩の上の 修道院', '⛪', 'Meteora monasteries on top of tall rock pillars'),  # ヨーロッパ(南)
('キンデルダイク', 'オランダ', '風車の ならぶ 水辺', '🌷', 'Kinderdijk windmills along a canal with tulips'),  # ヨーロッパ(西)
('ドラケンスバーグ', '南アフリカ', '緑の 山の かべ', '⛰️', 'Drakensberg mountain cliffs and green valley'),  # アフリカ
('ウルネスの木造教会', 'ノルウェー', '黒い 木の教会', '⛪', 'Urnes stave church dark wooden church on a fjord'),  # ヨーロッパ(中・東・北)
('ラヴォーのぶどう畑', 'スイス', '湖を 見おろす ぶどう畑', '🍇', 'Lavaux vineyard terraces above Lake Geneva'),  # ヨーロッパ(西)
('ヨセミテ', 'アメリカ', '大きな岩と 滝', '🌲', 'Yosemite valley with El Capitan and a waterfall'),  # 北アメリカ
('麗江古城', '中国', '雪山の ふもとの 古い町', '🏘️', 'Lijiang old town, tiled roofs and small canals with snowy Jade Dragon mountain behind'),  # 東アジア
('博物館島', 'ドイツ', '川の中の 島の博物館', '🏛️', 'Museum Island in Berlin with domed building by the river'),  # ヨーロッパ(西)
('ヴァレ・ド・メ', 'セーシェル', 'ヤシの 森', '🥥', 'Vallee de Mai palm forest with giant coco de mer palms'),  # アフリカ
('クスコ', 'ペルー', '石垣の 古い都', '🧱', 'Cusco stone walls and plaza'),  # 中南米
('フェズ旧市街', 'モロッコ', '色とりどりの 染めもの場', '🎨', 'Fez tannery with round colorful dye pits seen from above'),  # アフリカ
('スピシュ城', 'スロバキア', '丘の上の 大きな城あと', '🏰', 'Spis castle ruins on a hill'),  # ヨーロッパ(中・東・北)
('ヴェネツィア', 'イタリア', 'ゴンドラと 運河', '🛶', 'Venice canal with gondolas and colorful buildings'),  # ヨーロッパ(南)
('マルボルク城', 'ポーランド', '赤い れんがの お城', '🧱', 'Malbork castle red brick by the river'),  # ヨーロッパ(中・東・北)
('アユタヤ', 'タイ', '古い れんがの 塔', '🛕', 'Ayutthaya ancient brick stupas and ruins under blue sky'),  # 東南アジア
('武陵源', '中国', '柱のような 岩山', '🗻', 'Wulingyuan, tall sandstone pillars with green trees in floating mist'),  # 東アジア
('キト', 'エクアドル', '山の上の 古い都', '⛪', 'Quito old town with mountains'),  # 中南米
('ラポニア', 'スウェーデン', '雪原と トナカイと オーロラ', '🦌', 'Laponian area reindeer under green northern lights'),  # ヨーロッパ(中・東・北)
('ジャイアンツ・コーズウェー', 'イギリス', '六角形の 石の海岸', '🔷', 'Giants Causeway hexagonal basalt columns by the sea'),  # ヨーロッパ(西)
('カッパドキア', 'トルコ', '岩の町と 気球', '🎈', 'Cappadocia fairy chimneys with many hot-air balloons at sunrise'),  # 中央アジア・中東
('ラリベラ', 'エチオピア', '十字の形の 岩の教会', '✝️', 'Lalibela rock-hewn Church of Saint George in a cross shape seen from above'),  # アフリカ
('水原華城', '韓国', '石の城壁と 門', '🧱', 'Hwaseong fortress in Suwon, long stone walls and a gate tower with curved roof'),  # 東アジア
('アンベール城', 'インド', '丘の上の 城と ゾウ', '🐘', 'Amber Fort on a hill near Jaipur with a decorated elephant and a lake'),  # 南アジア
('サンティアゴ・デ・コンポステーラ', 'スペイン', '巡礼の 大聖堂', '🐚', 'Santiago de Compostela cathedral towers in a stone square'),  # ヨーロッパ(南)
('ルクセンブルク旧市街', 'ルクセンブルク', 'がけの上の 町', '🏰', 'Luxembourg old town on cliffs above a green valley'),  # ヨーロッパ(西)
('アツィナナナの雨林', 'マダガスカル', 'キツネザルの 森', '🐒', 'ring-tailed lemurs in a lush Madagascar rainforest'),  # アフリカ
('ボイン渓谷', 'アイルランド', '草の丘の 古いおはか', '🍀', 'Newgrange ancient grassy mound with white stone wall'),  # ヨーロッパ(西)
('イスファハーン', 'イラン', '青い モスクの 広場', '🕌', 'Naqsh-e Jahan square in Isfahan with a blue tiled mosque and fountains'),  # 中央アジア・中東
('シャンボール城', 'フランス', '森の中の お城', '🏰', 'Chateau de Chambord castle with many towers'),  # ヨーロッパ(西)
('ギザのピラミッド', 'エジプト', '砂漠の 三つのピラミッド', '🐪', 'Pyramids of Giza and the Sphinx with camels in the desert'),  # アフリカ
('アンコール・ワット', 'カンボジア', '朝日の 石の寺院', '🌅', 'Angkor Wat at sunrise reflected in a pond with palm trees'),  # 東南アジア
('西湖', '中国', '湖と 塔と 柳の木', '🌿', 'West Lake in Hangzhou, willow trees, stone bridge and a pagoda on the hill, lotus flowers'),  # 東アジア
('ルアンパバーン', 'ラオス', '金の屋根の お寺の町', '🛕', 'Luang Prabang golden-roofed temple with tiny distant monks in orange robes'),  # 東南アジア
('シーギリヤ', 'スリランカ', 'ジャングルの上の 岩の宮殿', '🪨', 'Sigiriya rock fortress rising above green jungle'),  # 南アジア
('バフラ城', 'オマーン', '土の とりで', '🏰', 'Bahla fort, mud-brick fortress with palm groves'),  # 中央アジア・中東
('中央アマゾン', 'ブラジル', '大きな川と ジャングル', '🐒', 'Amazon river and rainforest'),  # 中南米
('ジェンネ', 'マリ', '土の 大きなモスク', '🕌', 'Great Mosque of Djenne made of mud with wooden poles'),  # アフリカ
('グレート・バリア・リーフ', 'オーストラリア', 'サンゴと ウミガメ', '🐢', 'Great Barrier Reef with sea turtle'),  # オセアニア
('シャーリマール庭園', 'パキスタン', '噴水の ある庭', '⛲', 'Shalimar Gardens in Lahore, fountains, long pools and pavilions'),  # 南アジア
('ハルシュタット', 'オーストリア', '湖と山の 小さな町', '🏔️', 'Hallstatt village on a lake with mountains'),  # ヨーロッパ(西)
('グランド・キャニオン', 'アメリカ', '大きな 赤い谷', '🏜️', 'Grand Canyon at sunset'),  # 北アメリカ
('ポンペイ', 'イタリア', '火山の ふもとの 遺跡', '🌋', 'Pompeii ruins with Mount Vesuvius behind'),  # ヨーロッパ(南)
('カルタゴ', 'チュニジア', '海辺の 古代遺跡', '🏛️', 'Carthage ruins and columns by the blue Mediterranean sea'),  # アフリカ
('イースター島', 'チリ', 'ならんだ モアイ像', '🗿', 'Easter Island moai statues in a row'),  # 中南米
('ナハニ', 'カナダ', '大きな 滝', '💧', 'Virginia Falls in Nahanni'),  # 北アメリカ
('エディンバラ', 'イギリス', '丘の上の 城の町', '🏰', 'Edinburgh castle on a rock above the old town'),  # ヨーロッパ(西)
('キナバル山', 'マレーシア', 'ジャングルの上の 山', '⛰️', 'Mount Kinabalu rocky peak above green rainforest and clouds'),  # 東南アジア
('天壇', '中国', 'まるい 青い屋根の お堂', '🔵', 'Temple of Heaven in Beijing, round hall with triple blue-tiled roof on white marble terraces'),  # 東アジア
('フエ', 'ベトナム', '王宮の 門と はすの池', '🏯', 'Hue imperial citadel gate with lotus pond in front'),  # 東南アジア
('ポルト', 'ポルトガル', '川ぞいの カラフルな町', '🍷', 'Porto Ribeira colorful houses and an iron bridge over the river'),  # ヨーロッパ(南)
('ケルン大聖堂', 'ドイツ', '二本の 高い塔', '⛪', 'Cologne cathedral twin spires by the Rhine'),  # ヨーロッパ(西)
('フマユーン廟', 'インド', '赤い石と 白いドーム', '🕌', 'Humayun tomb in Delhi, red sandstone and white marble dome with gardens'),  # 南アジア
('トレド', 'スペイン', '丘の上の 古い都', '🏰', 'Toledo old city on a hill above a river'),  # ヨーロッパ(南)
('アンティグア', 'グアテマラ', '火山の ふもとの 黄色いアーチ', '🌋', 'Antigua Guatemala yellow arch with volcano'),  # 中南米
('プランバナン', 'インドネシア', 'とがった塔の 寺院', '🛕', 'Prambanan temple, tall pointed stone towers at golden hour'),  # 東南アジア
('カトマンズの谷', 'ネパール', '白い 大きな仏塔', '👁️', 'Boudhanath stupa white dome with colorful prayer flags'),  # 南アジア
('モン・サン=ミシェル', 'フランス', '海に うかぶ 修道院', '🏰', 'Mont Saint-Michel abbey island surrounded by water'),  # ヨーロッパ(西)
('キリマンジャロ', 'タンザニア', '雪の山と キリン', '🦒', 'Mount Kilimanjaro snowy top with giraffes and acacia trees'),  # アフリカ
('ベルン旧市街', 'スイス', '川に かこまれた町', '🐻', 'Bern old town in a river bend with red roofs'),  # ヨーロッパ(西)
('ビガン', 'フィリピン', '石だたみと 馬車の町', '🐴', 'Vigan cobblestone street with old Spanish houses and a horse carriage'),  # 東南アジア
('グアナフアト', 'メキシコ', 'カラフルな 坂の町', '🎨', 'Guanajuato colorful hillside houses'),  # 中南米
('エトナ山', 'イタリア', '雪の 火山', '🌋', 'Mount Etna snowy volcano with a smoke plume over Sicily'),  # ヨーロッパ(南)
('ヴィリニュス', 'リトアニア', '教会の 多い町', '⛪', 'Vilnius old town with church towers'),  # ヨーロッパ(中・東・北)
('ヘグラ', 'サウジアラビア', '砂漠の 岩の神殿', '🏜️', 'Hegra rock-cut tomb facade standing alone in a golden desert'),  # 中央アジア・中東
('イルリサット', 'デンマーク(グリーンランド)', '海に うかぶ 氷山', '🧊', 'Ilulissat icefjord with huge icebergs'),  # ヨーロッパ(中・東・北)
('メサ・ヴェルデ', 'アメリカ', 'がけの中の 家', '🏘️', 'Mesa Verde cliff dwellings'),  # 北アメリカ
('ナミブ砂海', 'ナミビア', '赤い 砂丘', '🏜️', 'Namib desert red sand dunes with a dead tree'),  # アフリカ
('兵馬俑', '中国', 'ずらりと ならぶ 土の兵隊', '🗿', 'Terracotta Army, rows of clay warrior statues in an excavation pit, warm light'),  # 東アジア
('ブダペスト', 'ハンガリー', '川ぞいの 議事堂', '🏛️', 'Budapest parliament on the Danube at dusk'),  # ヨーロッパ(中・東・北)
]
GOAL = ('世界遺産めぐり たっせい!', 'a celebratory world map made of flowers and colorful landmarks with a golden sunrise, fireworks in the sky')

if __name__ == '__main__':
    print('世界遺産の数:', len(W), '(目標 253)')
    names = [w[0] for w in W]
    dup = {n for n in names if names.count(n) > 1}
    if dup: print('かさなり:', dup)
    if '--prompts' in sys.argv:
        items = [(i + 1, w[4]) for i, w in enumerate(W)] + [('goal', GOAL[1])]
        for k in range(0, len(items), 4):
            print('\n'.join('%s: %s' % x for x in items[k:k + 4])); print('---')
    else:
        # 韓国・中国の 漢字の名前には ふりがな(ノブさん 12-10)。日本で ふだん 使う 読み方
        YOMI = {'昌徳宮': 'しょうとくきゅう', '桂林': 'けいりん', '楽山大仏': 'らくざんだいぶつ',
                '済州島': 'さいしゅうとう', '蘇州の庭園': 'そしゅうのていえん', '頤和園': 'いわえん', 'ハニ棚田': 'はにたなだ',
                '九寨溝': 'きゅうさいこう', '河回村': 'かかいそん', '故宮': 'こきゅう', '万里の長城': 'ばんりのちょうじょう',
                'ポタラ宮': 'ぽたらきゅう', '仏国寺': 'ぶっこくじ', '黄山': 'こうざん', '四川のパンダ': 'しせんのぱんだ',
                '麗江古城': 'れいこうこじょう', '武陵源': 'ぶりょうげん', '水原華城': 'すいげんかじょう', '西湖': 'せいこ',
                '天壇': 'てんだん', '兵馬俑': 'へいばよう'}
        miss = [w[0] for w in W if w[1] in ('韓国', '中国') and w[0] not in YOMI and w[0] != 'マカオ歴史地区']  # マカオは ふりがな なし(ノブさん 12-10)
        if miss: print('ふりがなが ない:', miss)
        data = [[w[0], w[2], w[3], w[1]] + ([YOMI[w[0]]] if w[0] in YOMI else []) for w in W]
        js = "'use strict';\n/* 世界遺産めぐり(tools/sekai_list.py から 自動で作る。直すときは そちらを直す) */\nvar SEKAI = " + json.dumps(data, ensure_ascii=False) + ";\n"
        Path(__file__).resolve().parent.parent.joinpath('sekai.js').write_text(js)
        print('sekai.js を作りました')
