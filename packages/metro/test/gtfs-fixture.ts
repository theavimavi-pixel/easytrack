// A tiny SYNTHETIC GTFS feed (not a real operator): Red A-B-C and Green C-D-E, interchange at C via a shared parent station.
export function makeGtfs(over: Record<string, string> = {}): Record<string, string> {
  const files: Record<string, string> = {
    'stops.txt': [
      'stop_id,stop_name,stop_lat,stop_lon,location_type,parent_station,zone_id',
      'A,Alpha,10.00,76.00,1,,za', 'A1,Alpha Platform,10.00,76.00,0,A,za',
      'B,Beta,10.01,76.00,1,,zb', 'B1,Beta Platform,10.01,76.00,0,B,zb',
      'C,"Gamma, Central",10.02,76.00,1,,zc', 'C1,Gamma Red Platform,10.02,76.00,0,C,zc', 'C2,Gamma Green Platform,10.02,76.00,0,C,zc',
      'D,Delta,10.02,76.01,1,,zd', 'D1,Delta Platform,10.02,76.01,0,D,zd',
      'E,Epsilon,10.02,76.02,1,,ze', 'E1,Epsilon Platform,10.02,76.02,0,E,ze',
    ].join('\r\n'),
    'routes.txt': ['route_id,route_short_name,route_long_name,route_type,route_color', 'R1,,Red Line,1,FF0000', 'R2,G,Green Line,1,00AA00'].join('\n'),
    'trips.txt': ['route_id,service_id,trip_id,direction_id', 'R1,WK,T1,0', 'R1,WK,T1r,1', 'R2,WK,T2,0', 'R2,WK,T2r,1'].join('\n'),
    'stop_times.txt': [
      'trip_id,arrival_time,departure_time,stop_id,stop_sequence,shape_dist_traveled',
      'T1,08:00:00,08:00:30,A1,1,0', 'T1,08:03:00,08:03:30,B1,2,1.2', 'T1,08:07:00,08:07:00,C1,3,2.5',
      'T1r,09:00:00,09:00:30,C1,1,0', 'T1r,09:03:00,09:03:30,B1,2,1.3', 'T1r,09:07:00,09:07:00,A1,3,2.5',
      'T2,08:10:00,08:10:30,C2,1,0', 'T2,08:13:00,08:13:30,D1,2,1.0', 'T2,08:17:00,08:17:00,E1,3,2.1',
      'T2r,09:10:00,09:10:30,E1,1,0', 'T2r,09:13:00,09:13:30,D1,2,1.1', 'T2r,09:17:00,09:17:00,C2,3,2.1',
    ].join('\n'),
    'calendar.txt': ['service_id,monday,start_date,end_date', 'WK,1,20260101,20261231'].join('\n'),
    'fare_attributes.txt': ['fare_id,price,currency_type,payment_method,transfers', 'F10,10,INR,0,', 'F20,20,INR,0,', 'F30,30,INR,0,', 'F40,40,INR,0,'].join('\n'),
    'fare_rules.txt': ['fare_id,origin_id,destination_id', 'F10,za,zb', 'F10,zb,zc', 'F20,za,zc', 'F10,zc,zd', 'F10,zd,ze', 'F20,zc,ze', 'F30,za,zd', 'F40,za,ze'].join('\n'),
  };
  return { ...files, ...over };
}
