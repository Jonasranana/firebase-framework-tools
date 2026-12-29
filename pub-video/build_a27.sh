# bash build_a27.sh a15 : la version de 15 s (sinon celle de 25 s).
# DE=158 A=290 bash build_a27.sh : refait seulement ces images, si les autres sont encore là.
# Pub « 2027 » (index27.html) : musique, bruitages, images et vidéos. Environ 8 min sur 4 cœurs.
set -e
cd "$(dirname "$0")"; mkdir -p out3; export VER=${1:-a27} PAGE=index27.html NOEL=0
[ $VER = a15 ] && { export DUREE=15; NOM=IP5_2027_15s; } || { export DUREE=25; NOM=IP5_2027; }
node music2.cjs; node sfx2.cjs
ffmpeg -loglevel error -y -i music_$VER.wav -i sfx_$VER.wav -filter_complex "[0]volume=0.75[m];[1]volume=0.7[s];[m][s]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5:LRA=11" -ar 44100 mix_$VER.wav
ffmpeg -loglevel error -y -i sfx_$VER.wav -af loudnorm=I=-20:TP=-2 -ar 44100 sfxonly_$VER.wav
for f in v s; do
  n=$([ $f = v ] && echo 9x16 || echo 1x1); [ -n "$DE" ] || rm -rf fr3_${VER}_$f; node render2.cjs $f fr3_${VER}_$f
  ffmpeg -loglevel error -y -framerate 30 -i fr3_${VER}_$f/%04d.png -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -profile:v high -movflags +faststart silent3_${VER}_$f.mp4
  ffmpeg -loglevel error -y -i silent3_${VER}_$f.mp4 -i mix_$VER.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out3/${NOM}_$n.mp4
  ffmpeg -loglevel error -y -i silent3_${VER}_$f.mp4 -i sfxonly_$VER.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out3/${NOM}_${n}_sans_musique.mp4
done
echo FINI
