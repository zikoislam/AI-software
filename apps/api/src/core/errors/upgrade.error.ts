export class UpgradeRequiredError extends Error {
  public readonly httpStatusCode = 426;
  public readonly errorCode = "UPGRADE_REQUIRED";

  constructor(message = "Client version is outdated and no longer supported. Please upgrade.") {
    super(message);
    this.name = "UpgradeRequiredError";
  }
}

