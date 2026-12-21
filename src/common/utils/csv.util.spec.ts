import { toCsv, type CsvColumn } from './csv.util';

interface Row {
  name: string;
  quantity: number;
  active: boolean;
  createdAt: Date | null;
  note?: string;
}

const columns: CsvColumn<Row>[] = [
  { header: 'Name', value: (row) => row.name },
  { header: 'Quantity', value: (row) => row.quantity },
  { header: 'Active', value: (row) => row.active },
  { header: 'Created At', value: (row) => row.createdAt },
  { header: 'Note', value: (row) => row.note },
];

describe('toCsv', () => {
  it('emits the header row for an empty data set', () => {
    expect(toCsv([], columns)).toBe('Name,Quantity,Active,Created At,Note');
  });

  it('formats scalars, dates and missing values', () => {
    const csv = toCsv(
      [
        {
          name: 'Arduino Uno',
          quantity: 12,
          active: true,
          createdAt: new Date('2026-12-21T08:00:00.000Z'),
        },
      ],
      columns,
    );

    expect(csv).toBe(
      [
        'Name,Quantity,Active,Created At,Note',
        'Arduino Uno,12,true,2026-12-21T08:00:00.000Z,',
      ].join('\r\n'),
    );
  });

  it('quotes values containing commas, quotes and newlines', () => {
    const csv = toCsv(
      [
        {
          name: 'Sensor, "v2"',
          quantity: 1,
          active: false,
          createdAt: null,
          note: 'line one\nline two',
        },
      ],
      columns,
    );

    expect(csv.split('\r\n')).toEqual([
      'Name,Quantity,Active,Created At,Note',
      '"Sensor, ""v2""",1,false,,"line one\nline two"',
    ]);
  });

  it('neutralizes spreadsheet formula prefixes in text cells', () => {
    const csv = toCsv(
      [
        {
          name: '=SUM(A1:A2)',
          quantity: -5,
          active: false,
          createdAt: null,
          note: '+cmd',
        },
      ],
      columns,
    );

    expect(csv.split('\r\n')[1]).toBe("'=SUM(A1:A2),-5,false,,'+cmd");
  });

  it('respects the configured column order', () => {
    const csv = toCsv(
      [{ name: 'Oscilloscope', quantity: 3, active: true, createdAt: null }],
      [
        { header: 'Quantity', value: (row) => row.quantity },
        { header: 'Name', value: (row) => row.name },
      ],
    );

    expect(csv).toBe(['Quantity,Name', '3,Oscilloscope'].join('\r\n'));
  });
});
