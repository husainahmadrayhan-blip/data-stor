const registrationNumberParameterNames = new Set(["brn", "brc"]);

export function hasRegistrationNumberSearchParam(params: URLSearchParams): boolean {
  return [...params.keys()].some((name) => registrationNumberParameterNames.has(name.toLowerCase()));
}
