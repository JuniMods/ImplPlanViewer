/** The data arrived, but it does not even say which repositories there are. */
export class MissingDataError extends Error {
  readonly details: string[]

  constructor(details: string[]) {
    super('The app was built without a valid list of repositories.')
    this.name = 'MissingDataError'
    this.details = details
  }
}
