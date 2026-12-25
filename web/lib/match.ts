// GenRank.com의 산 이름을 지명 사전(data/gazetteer.json)의 봉우리에 맞춘다.

export type Place = { name: string; elev: number; lat: number; lon: number };

export function baseName(name: string): string {
  return name.replace(/\(.*?\)/g, "").replace(/국립공원|도립공원|군립공원/g, "").replace(/\s+/g, "");
}

/** 산 이름만 맞춘다. 둘레길이나 코스처럼 산 전체가 아닌 이름은 건너뛴다. */
export function findPlace(entity: string, gazetteer: Record<string, Place>): { base: string; place: Place } | null {
  const base = baseName(entity);
  return Object.hasOwn(gazetteer, base) ? { base, place: gazetteer[base] } : null;
}
