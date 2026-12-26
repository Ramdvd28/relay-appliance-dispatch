SELECT t.name AS technician, s.day, s.slot AS hour_ist, u.name AS customer,
       v.appliance, v.status, v.human AS hold, v.reason
FROM relay_demo.schedule s
JOIN relay_demo.technicians t ON t.id=s.technician
JOIN relay_demo.visits v ON v.id=s.visit
JOIN relay_demo.customers u ON u.id=v.customer
WHERE s.day = (now() AT TIME ZONE 'Asia/Kolkata')::date + 1
ORDER BY t.name,s.slot;
