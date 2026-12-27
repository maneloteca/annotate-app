import type { Annotation, DatasetImage, LabelClass, Project } from '../types/annotation';
import { deriveObjectColor, generateId, readImageDimensions } from './geometry';

export interface TaxonomyPreset {
  id: string;
  name: string;
  description: string;
  classes: Array<{
    name: string;
    color: string;
    objects: Array<{ name: string; hotkey?: string }>;
  }>;
}

export const TAXONOMY_PRESETS: TaxonomyPreset[] = [
  {
    id: 'autonomous_mobility',
    name: 'Urban Mobility & City Scenes',
    description: 'City vehicles, pedestrians, cyclists, road markings, and street infrastructure details.',
    classes: [
      {
        name: 'Vehicle',
        color: '#38BDF8',
        objects: [
          { name: 'Car', hotkey: '1' },
          { name: 'Bus', hotkey: '2' },
          { name: 'Bicycle', hotkey: '3' },
          { name: 'Tram', hotkey: '4' },
        ],
      },
      {
        name: 'Person',
        color: '#34D399',
        objects: [
          { name: 'Pedestrian', hotkey: '5' },
          { name: 'Cyclist', hotkey: '6' },
        ],
      },
      {
        name: 'Road & Infrastructure',
        color: '#FBBF24',
        objects: [
          { name: 'Lane Line', hotkey: '7' },
          { name: 'Crosswalk', hotkey: '8' },
          { name: 'Traffic Light', hotkey: '9' },
          { name: 'Street Sign' },
          { name: 'Signal Button' },
        ],
      },
    ],
  },
  {
    id: 'apparel_human',
    name: 'Apparel & Human Parsing',
    description: 'Body parts, garments, accessories, and structural seam/lane guides.',
    classes: [
      {
        name: 'Body',
        color: '#38BDF8',
        objects: [
          { name: 'Face', hotkey: '1' },
          { name: 'Hand', hotkey: '2' },
          { name: 'Arm' },
        ],
      },
      {
        name: 'Clothes',
        color: '#34D399',
        objects: [
          { name: 'Dress', hotkey: '3' },
          { name: 'Jacket', hotkey: '4' },
          { name: 'Trousers', hotkey: '5' },
          { name: 'Footwear', hotkey: '6' },
        ],
      },
      {
        name: 'Accessories',
        color: '#FBBF24',
        objects: [
          { name: 'Handbag', hotkey: '7' },
          { name: 'Eyewear', hotkey: '8' },
        ],
      },
      {
        name: 'Structure',
        color: '#F472B6',
        objects: [
          { name: 'Seam Line', hotkey: '9' },
          { name: 'Crosswalk Line' },
          { name: 'Vehicle' },
        ],
      },
    ],
  },
  {
    id: 'general_vision',
    name: 'General Object & Scene',
    description: 'Clean starter hierarchy for people, indoor items, and outdoor objects.',
    classes: [
      {
        name: 'Subject',
        color: '#38BDF8',
        objects: [
          { name: 'Person', hotkey: '1' },
          { name: 'Animal', hotkey: '2' },
        ],
      },
      {
        name: 'Object',
        color: '#A78BFA',
        objects: [
          { name: 'Product', hotkey: '3' },
          { name: 'Tool', hotkey: '4' },
          { name: 'Furniture', hotkey: '5' },
        ],
      },
      {
        name: 'Region',
        color: '#FB923C',
        objects: [
          { name: 'Boundary Line', hotkey: '6' },
          { name: 'Landmark Point', hotkey: '7' },
        ],
      },
    ],
  },
  {
    id: 'blank',
    name: 'Blank Custom Taxonomy',
    description: 'Start with one editable Class and Object and build your own tree.',
    classes: [
      {
        name: 'Primary',
        color: '#38BDF8',
        objects: [{ name: 'Target', hotkey: '1' }],
      },
    ],
  },
];

export function buildClassesFromPreset(presetId: string): LabelClass[] {
  const preset = TAXONOMY_PRESETS.find((p) => p.id === presetId) ?? TAXONOMY_PRESETS[0];
  return preset.classes.map((cls) => {
    const classId = generateId('cls');
    return {
      id: classId,
      name: cls.name,
      color: cls.color,
      visible: true,
      objects: cls.objects.map((obj, idx) => ({
        id: generateId('obj'),
        classId,
        name: obj.name,
        color: deriveObjectColor(cls.color, idx),
        hotkey: obj.hotkey,
        visible: true,
      })),
    };
  });
}

const SAMPLE_ASSETS = {
  crosswalk: '/src/assets/images/sample_urban_crosswalk_1795503307794.jpg',
  avenueTraffic: '/src/assets/images/city_avenue_traffic_1795895097612.jpg',
  duskTransit: '/src/assets/images/city_dusk_transit_1795895099437.jpg',
  streetDetail: '/src/assets/images/city_street_detail_1795895098466.jpg',
};

const LEGACY_APPAREL_SEED_MARKERS = [
  'sample_studio_dress_portrait_',
  'sample_streetwear_jacket_',
  'sample_tailoring_hands_',
];

export function hasLegacyStarterSeedUrl(seedUrl?: string): boolean {
  if (!seedUrl) return false;
  return LEGACY_APPAREL_SEED_MARKERS.some((marker) => seedUrl.includes(marker));
}

const defaultAttrs = { occluded: false, truncated: false, crowd: false };

function findIds(classes: LabelClass[], className: string, objectName: string) {
  const cls = classes.find((c) => c.name === className) ?? classes[0];
  const obj = cls.objects.find((o) => o.name === objectName) ?? cls.objects[0];
  return { classId: cls.id, objectId: obj.id };
}

export async function createStarterProjectAndImages(): Promise<{
  project: Project;
  images: DatasetImage[];
}> {
  const now = Date.now();
  const projectId = generateId('proj');
  const classes = buildClassesFromPreset('autonomous_mobility');

  const safeDims = async (url: string) => {
    try {
      return await readImageDimensions(url);
    } catch {
      return { width: 1200, height: 900 };
    }
  };

  const [d1, d2, d3, d4] = await Promise.all([
    safeDims(SAMPLE_ASSETS.crosswalk),
    safeDims(SAMPLE_ASSETS.avenueTraffic),
    safeDims(SAMPLE_ASSETS.duskTransit),
    safeDims(SAMPLE_ASSETS.streetDetail),
  ]);

  const px = (n: number, total: number) => Math.round(n * total);

  // 1. City Scene: European intersection & crosswalk
  const img1Id = generateId('img');
  const img1Annotations: Annotation[] = [
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Vehicle', 'Car'),
      x: px(0.045, d1.width),
      y: px(0.468, d1.height),
      width: px(0.326, d1.width),
      height: px(0.194, d1.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Silver compact hatchback stopped before crosswalk',
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Vehicle', 'Tram'),
      x: px(0.732, d1.width),
      y: px(0.405, d1.height),
      width: px(0.088, d1.width),
      height: px(0.084, d1.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Person', 'Pedestrian'),
      x: px(0.432, d1.width),
      y: px(0.435, d1.height),
      width: px(0.088, d1.width),
      height: px(0.328, d1.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Person', 'Pedestrian'),
      x: px(0.532, d1.width),
      y: px(0.408, d1.height),
      width: px(0.106, d1.width),
      height: px(0.382, d1.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Road & Infrastructure', 'Traffic Light'),
      x: px(0.522, d1.width),
      y: px(0.298, d1.height),
      width: px(0.032, d1.width),
      height: px(0.088, d1.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'polyline',
      ...findIds(classes, 'Road & Infrastructure', 'Crosswalk'),
      points: [
        { x: px(0.198, d1.width), y: px(0.768, d1.height) },
        { x: px(0.538, d1.width), y: px(0.835, d1.height) },
        { x: px(0.916, d1.width), y: px(0.912, d1.height) },
      ],
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Leading zebra crossing edge',
      source: 'manual',
    },
  ];

  // 2. City Scene: Daytime downtown avenue with traffic & bike lane
  const img2Id = generateId('img');
  const img2Annotations: Annotation[] = [
    {
      id: generateId('ann'),
      type: 'polygon',
      ...findIds(classes, 'Vehicle', 'Car'),
      points: [
        { x: px(0.254, d2.width), y: px(0.618, d2.height) },
        { x: px(0.308, d2.width), y: px(0.562, d2.height) },
        { x: px(0.406, d2.width), y: px(0.564, d2.height) },
        { x: px(0.456, d2.width), y: px(0.618, d2.height) },
        { x: px(0.456, d2.width), y: px(0.692, d2.height) },
        { x: px(0.388, d2.width), y: px(0.728, d2.height) },
        { x: px(0.256, d2.width), y: px(0.718, d2.height) },
        { x: px(0.245, d2.width), y: px(0.668, d2.height) },
      ],
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Foreground dark blue sedan segmentation',
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Vehicle', 'Car'),
      x: px(0.494, d2.width),
      y: px(0.554, d2.height),
      width: px(0.13, d2.width),
      height: px(0.13, d2.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Vehicle', 'Bus'),
      x: px(0.38, d2.width),
      y: px(0.478, d2.height),
      width: px(0.062, d2.width),
      height: px(0.074, d2.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Person', 'Cyclist'),
      x: px(0.68, d2.width),
      y: px(0.552, d2.height),
      width: px(0.086, d2.width),
      height: px(0.308, d2.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Cyclist riding in painted green bike lane',
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Vehicle', 'Bicycle'),
      x: px(0.686, d2.width),
      y: px(0.695, d2.height),
      width: px(0.062, d2.width),
      height: px(0.165, d2.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs, occluded: true },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Road & Infrastructure', 'Traffic Light'),
      x: px(0.568, d2.width),
      y: px(0.204, d2.height),
      width: px(0.033, d2.width),
      height: px(0.095, d2.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'polyline',
      ...findIds(classes, 'Road & Infrastructure', 'Lane Line'),
      points: [
        { x: px(0.015, d2.width), y: px(0.945, d2.height) },
        { x: px(0.195, d2.width), y: px(0.855, d2.height) },
        { x: px(0.355, d2.width), y: px(0.768, d2.height) },
      ],
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Dashed white vehicle lane divider',
      source: 'manual',
    },
  ];

  // 3. City Scene: Blue-hour European boulevard with tram & headlights
  const img3Id = generateId('img');
  const img3Annotations: Annotation[] = [
    {
      id: generateId('ann'),
      type: 'polygon',
      ...findIds(classes, 'Vehicle', 'Tram'),
      points: [
        { x: px(0.435, d3.width), y: px(0.48, d3.height) },
        { x: px(0.525, d3.width), y: px(0.476, d3.height) },
        { x: px(0.652, d3.width), y: px(0.524, d3.height) },
        { x: px(0.652, d3.width), y: px(0.598, d3.height) },
        { x: px(0.548, d3.width), y: px(0.668, d3.height) },
        { x: px(0.438, d3.width), y: px(0.668, d3.height) },
        { x: px(0.428, d3.width), y: px(0.602, d3.height) },
      ],
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Illuminated T4 city tram contour',
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Vehicle', 'Car'),
      x: px(0.062, d3.width),
      y: px(0.584, d3.height),
      width: px(0.184, d3.width),
      height: px(0.135, d3.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Vehicle', 'Car'),
      x: px(0.274, d3.width),
      y: px(0.576, d3.height),
      width: px(0.128, d3.width),
      height: px(0.106, d3.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Person', 'Cyclist'),
      x: px(0.682, d3.width),
      y: px(0.56, d3.height),
      width: px(0.03, d3.width),
      height: px(0.092, d3.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Person', 'Pedestrian'),
      x: px(0.884, d3.width),
      y: px(0.574, d3.height),
      width: px(0.056, d3.width),
      height: px(0.18, d3.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Person', 'Pedestrian'),
      x: px(0.934, d3.width),
      y: px(0.578, d3.height),
      width: px(0.052, d3.width),
      height: px(0.18, d3.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'polyline',
      ...findIds(classes, 'Road & Infrastructure', 'Lane Line'),
      points: [
        { x: px(0.452, d3.width), y: px(0.672, d3.height) },
        { x: px(0.285, d3.width), y: px(0.818, d3.height) },
        { x: px(0.088, d3.width), y: px(0.992, d3.height) },
      ],
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Outer tram rail track guide',
      source: 'manual',
    },
  ];

  // 4. City Detail: Close-up pedestrian signal, street sign & crosswalk push-button box
  const img4Id = generateId('img');
  const img4Annotations: Annotation[] = [
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Road & Infrastructure', 'Traffic Light'),
      x: px(0.21, d4.width),
      y: px(0.068, d4.height),
      width: px(0.132, d4.width),
      height: px(0.336, d4.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Pedestrian crossing signal showing green walk icon',
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'polygon',
      ...findIds(classes, 'Road & Infrastructure', 'Street Sign'),
      points: [
        { x: px(0.614, d4.width), y: px(0.12, d4.height) },
        { x: px(0.888, d4.width), y: px(0.308, d4.height) },
        { x: px(0.886, d4.width), y: px(0.434, d4.height) },
        { x: px(0.61, d4.width), y: px(0.302, d4.height) },
      ],
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Angled enameled street name plaque',
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'bbox',
      ...findIds(classes, 'Road & Infrastructure', 'Signal Button'),
      x: px(0.588, d4.width),
      y: px(0.502, d4.height),
      width: px(0.192, d4.width),
      height: px(0.426, d4.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Weathered cast-iron crosswalk push-button housing',
      source: 'manual',
    },
    {
      id: generateId('ann'),
      type: 'keypoint',
      ...findIds(classes, 'Road & Infrastructure', 'Signal Button'),
      x: px(0.698, d4.width),
      y: px(0.752, d4.height),
      visible: true,
      locked: false,
      attributes: { ...defaultAttrs },
      note: 'Push-button actuator center',
      source: 'manual',
    },
  ];

  const images: DatasetImage[] = [
    {
      id: img1Id,
      projectId,
      fileName: 'city_crosswalk_001.jpg',
      mimeType: 'image/jpeg',
      width: d1.width,
      height: d1.height,
      split: 'train',
      status: 'verified',
      caption:
        'Wide-angle daytime street scene at a European intersection showing two pedestrians crossing painted white zebra stripes while a silver compact hatchback waits at the stop line and a modern tram approaches along the right avenue.',
      shortCaption: 'Two pedestrians crossing city crosswalk beside waiting hatchback and tram',
      tags: ['city-scene', 'crosswalk', 'pedestrians', 'tram', 'daytime'],
      annotations: img1Annotations,
      seedUrl: SAMPLE_ASSETS.crosswalk,
      createdAt: now - 4000,
      updatedAt: now - 4000,
    },
    {
      id: img2Id,
      projectId,
      fileName: 'city_avenue_traffic_002.jpg',
      mimeType: 'image/jpeg',
      width: d2.width,
      height: d2.height,
      split: 'train',
      status: 'labeled',
      caption:
        'Daytime urban avenue intersection with a dark blue sedan and white hatchback traveling along painted lane markings, a cyclist riding in a green bike lane on the right, approaching transit buses, and overhead traffic signals.',
      shortCaption: 'Downtown city avenue traffic with cars, transit buses, and cyclist in bike lane',
      tags: ['city-scene', 'traffic', 'bike-lane', 'cyclist', 'intersection'],
      annotations: img2Annotations,
      seedUrl: SAMPLE_ASSETS.avenueTraffic,
      createdAt: now - 3000,
      updatedAt: now - 3000,
    },
    {
      id: img3Id,
      projectId,
      fileName: 'city_dusk_transit_003.jpg',
      mimeType: 'image/jpeg',
      width: d3.width,
      height: d3.height,
      split: 'val',
      status: 'verified',
      caption:
        'Blue-hour evening photograph of a European city boulevard where an illuminated T4 tram glides down steel tracks beside two cars with warm headlights reflecting off wet pavement and pedestrians strolling past lit cafe storefronts.',
      shortCaption: 'Illuminated city tram and cars along wet boulevard at blue hour',
      tags: ['city-scene', 'dusk', 'tram', 'headlights', 'low-light'],
      annotations: img3Annotations,
      seedUrl: SAMPLE_ASSETS.duskTransit,
      createdAt: now - 2000,
      updatedAt: now - 2000,
    },
    {
      id: img4Id,
      projectId,
      fileName: 'city_signal_detail_004.jpg',
      mimeType: 'image/jpeg',
      width: d4.width,
      height: d4.height,
      split: 'test',
      status: 'in_progress',
      caption:
        'Close-up detail study of historic city street infrastructure featuring a glowing green pedestrian walk signal, an angled blue-and-white enameled Church Street sign, and a weathered cast-iron crosswalk push-button box mounted on a dark metal post.',
      shortCaption: 'Close-up detail of pedestrian walk signal, enameled street sign, and push button',
      tags: ['city-detail', 'close-up', 'street-sign', 'traffic-signal', 'infrastructure'],
      annotations: img4Annotations,
      seedUrl: SAMPLE_ASSETS.streetDetail,
      createdAt: now - 1000,
      updatedAt: now - 1000,
    },
  ];

  const project: Project = {
    id: projectId,
    name: 'Urban Mobility & City Scenes',
    description:
      'City street scenes and urban infrastructure detail starter dataset with bounding boxes, polygon segmentations, lane/crosswalk polylines, and keypoints.',
    classes,
    activeImageId: img1Id,
    createdAt: now,
    updatedAt: now,
  };

  return { project, images };
}
