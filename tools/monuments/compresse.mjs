// Compresse les .glb des monuments : positions entières, normales sur 8 bits, meshopt. node compresse.mjs entrée.glb sortie.glb [bits]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [, , e, s, bits = '16'] = process.argv;
const doc = await io.read(e);
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: +bits, quantizeNormal: 8, quantizeTexcoord: 14, quantizeGeneric: 8, quantizeColor: 8, quantizationVolume: 'mesh' }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(s, doc);
