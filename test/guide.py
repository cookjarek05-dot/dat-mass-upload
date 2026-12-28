# The file-building script from the October team guide (same header, defaults and layout), used as the reference.
import sys, json, datetime
job=json.load(open(sys.argv[1]))
HEADER=("Pickup Earliest*,Pickup Latest,Length (ft)*,Weight (lbs)*,Full/Partial*,Equipment*,"
"Use Private Network*,Private Network Rate,Allow Private Network Booking,"
"Allow Private Network Bidding,Use DAT Loadboard*,DAT Loadboard Rate,"
"Allow DAT Loadboard Booking,Use Extended Network,Contact Method*,Origin City*,"
"Origin State*,Origin Postal Code,Destination City*,Destination State*,"
"Destination Postal Code,Comment,Commodity,Reference ID")
f=lambda s:(lambda d:f"{d.month}/{d.day}/{d.year}")(datetime.datetime.strptime(s,"%m/%d/%Y"))
rows=[[f(job["start"]),f(job["end"]),"53","35000","Full",eq,"no","","","","yes","","","","primary phone",oc,os_,"",dc,ds,"","","",""] for oc,os_,dc,ds,eq in job["loads"]]
open(sys.argv[2],"w",encoding="ascii",newline="").write(HEADER+"\r\n"+"\r\n".join(",".join(r) for r in rows)+"\r\n")
