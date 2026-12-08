import pcbnew, sys, os
for f in sys.argv[1:]:
    b = pcbnew.LoadBoard(f)
    filler = pcbnew.ZONE_FILLER(b)
    filler.Fill(b.Zones())
    out = f.replace('.kicad_pcb', '_filled.kicad_pcb')
    pcbnew.SaveBoard(out, b)
    rpt = f.replace('.kicad_pcb', '_drc.rpt')
    pcbnew.WriteDRCReport(b, rpt, pcbnew.EDA_UNITS_MILLIMETRES, True)
    print(f, 'zones', len(b.Zones()), 'fps', len(b.GetFootprints()), 'tracks', len(b.GetTracks()))
    for z in b.Zones():
        print('  zone', z.GetNetname(), z.GetLayerName(), 'filled area mm2 = %.1f' % (z.GetFilledArea()/1e12) if hasattr(z,'GetFilledArea') else '')
