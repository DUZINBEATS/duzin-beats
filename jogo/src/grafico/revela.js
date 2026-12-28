// A "revelação" da foto: a curva que transforma luz em cor de tela, igual para tudo que é desenhado.
// Curva de filme (ACES aproximada), sombra puxando para o frio, claro para o quente e cor menos gritada,
// que é o que separa cara de câmera de cara de desenho.
import * as THREE from 'three';

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `
vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure * .78;
  color = (color*(2.51*color + .03)) / (color*(2.43*color + .59) + .14);        // curva de filme
  color = clamp(color, 0., 1.);
  float l = dot(color, vec3(.2126, .7152, .0722)), forte = max(max(color.r, color.g), color.b) - min(min(color.r, color.g), color.b);
  color = mix(vec3(l), color, .84 - .22*forte);                                   // quanto mais gritada a cor, mais ela cede
  color += (vec3(-.012, .000, .016)*(1. - l) + vec3(.014, .004, -.014)*l) * smoothstep(0., .25, l); // sombra fria, luz quente
  return clamp(color, 0., 1.);
}`,
);
export const REVELA = THREE.CustomToneMapping;
