export enum LedgerSource {
  Manual = 'manual',
  OnlineGateway = 'online_gateway',
  PaymentLink = 'payment_link',
  PosOfsale = 'pos_ofsale',
  PosTeamsystem = 'pos_teamsystem',
  Wallet = 'wallet',
  Agreement = 'agreement',
  ReservationSplit = 'reservation_split',
  /** What a booking of the old management had already taken, in one entry. */
  OpeningBalance = 'opening_balance',
}
