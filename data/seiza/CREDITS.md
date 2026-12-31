# 星座めぐりのデータの出どころ

- 星の位置・距離・明るさ・色: HYG Database v4.1 (astronexus/HYG-Database, commit c7f7f88) — CC BY-SA 4.0
  https://github.com/astronexus/HYG-Database
  stars.json はこれを ナンプレ用に 小さく まとめたもの(同じ CC BY-SA 4.0)。
- 星座の線(どの星を つなぐか): Stellarium の「modern」(stellarium/stellarium, commit 69b2bf3)
- 作り方: tools/seiza_build.py → tools/seiza_meta.py
