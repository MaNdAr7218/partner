import psycopg2

passwords = ['542107', 'postgres', 'admin', 'root', 'password', '']
success = None

for p in passwords:
    try:
        conn = psycopg2.connect(host='127.0.0.1', user='postgres', password=p)
        conn.close()
        success = p
        break
    except Exception as e:
        pass

if success is not None:
    print(f"SUCCESS:{success}")
else:
    print("FAILED")
