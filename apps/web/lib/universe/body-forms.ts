import type { ModelId } from "@platform/viewer3d";

/**
 * A robot's general body plan, set on its profile in the Studio (content.entities.body_form;
 * util.body_form_codes() in migration 20261228000001 refuses any other code). It places
 * humanoids in their category and picks the ORIGINAL illustrative 3D model that explains this
 * kind of body (20261230000001 adds floor_cleaner and towed_implement; 20270122000001 adds the
 * underwater, space, in-body and personal transport forms). That model is never presented as the product: a model of the robot itself needs
 * a licence and content checks (content.assets_3d).
 */
export const BODY_FORM_CODES = [
  "humanoid",
  "quadruped",
  "robot_arm",
  "mobile_manipulator",
  "wheeled_delivery",
  "wheeled_field",
  "multirotor",
  "floor_cleaner",
  "towed_implement",
  "underwater_vehicle",
  "planetary_rover",
  "free_flyer",
  "capsule",
  "personal_transporter",
  "other",
] as const;
export type BodyFormCode = (typeof BODY_FORM_CODES)[number];

export interface BodyForm {
  code: BodyFormCode;
  /** For the Studio list and the profile: "Four-legged robot". */
  name: string;
  /** The illustrative explorer model for this body plan, if there is one. */
  explorerModel: ModelId | null;
  /** "an illustrative four-legged robot", for the link on the profile. */
  modelPhrase: string | null;
}

export const BODY_FORMS: readonly BodyForm[] = [
  {
    code: "humanoid",
    name: "Humanoid",
    explorerModel: "humanoid",
    modelPhrase: "an illustrative humanoid",
  },
  {
    code: "quadruped",
    name: "Four-legged robot",
    explorerModel: "quadruped",
    modelPhrase: "an illustrative four-legged robot",
  },
  {
    code: "robot_arm",
    name: "Robot arm",
    explorerModel: "industrial-arm",
    modelPhrase: "an illustrative robot arm",
  },
  {
    code: "mobile_manipulator",
    name: "Mobile robot with an arm",
    explorerModel: "mobile-manipulator",
    modelPhrase: "an illustrative mobile robot with an arm",
  },
  {
    code: "wheeled_delivery",
    name: "Small wheeled delivery robot",
    explorerModel: "delivery-robot",
    modelPhrase: "an illustrative delivery robot",
  },
  {
    code: "wheeled_field",
    name: "Wheeled field robot",
    explorerModel: "field-robot",
    modelPhrase: "an illustrative field robot",
  },
  {
    code: "multirotor",
    name: "Multirotor drone",
    explorerModel: "drone",
    modelPhrase: "an illustrative multirotor drone",
  },
  {
    code: "floor_cleaner",
    name: "Floor-cleaning robot",
    explorerModel: "floor-cleaner",
    modelPhrase: "an illustrative floor-cleaning robot",
  },
  {
    code: "towed_implement",
    name: "Towed field implement",
    explorerModel: "field-implement",
    modelPhrase: "an illustrative towed field implement",
  },
  {
    code: "underwater_vehicle",
    name: "Underwater vehicle",
    explorerModel: "underwater-vehicle",
    modelPhrase: "an illustrative underwater vehicle",
  },
  {
    code: "planetary_rover",
    name: "Planetary rover",
    explorerModel: "planetary-rover",
    modelPhrase: "an illustrative planetary rover",
  },
  {
    code: "free_flyer",
    name: "Free-flying space robot",
    explorerModel: "free-flyer",
    modelPhrase: "an illustrative free-flying space robot",
  },
  {
    code: "capsule",
    name: "In-body capsule or microrobot",
    explorerModel: "capsule-robot",
    modelPhrase: "an illustrative in-body capsule robot",
  },
  {
    code: "personal_transporter",
    name: "Self-driving chair for one person",
    explorerModel: "personal-transporter",
    modelPhrase: "an illustrative self-driving chair",
  },
  { code: "other", name: "Other", explorerModel: null, modelPhrase: null },
];

const BY_CODE = new Map<string, BodyForm>(BODY_FORMS.map((f) => [f.code, f]));

export function isBodyFormCode(value: unknown): value is BodyFormCode {
  return typeof value === "string" && BY_CODE.has(value);
}

export function bodyFormByCode(code: string | null | undefined): BodyForm | null {
  return code ? (BY_CODE.get(code) ?? null) : null;
}
