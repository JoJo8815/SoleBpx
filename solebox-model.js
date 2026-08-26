import * as THREE from 'three';
import './solebox-parts.js';

const stage = document.querySelector('three-d-stage');
await stage.ready;
const { group } = window.buildSoleBox(THREE, { tiers: 12, cols: 4, labels: false });
stage.setObject(group);
